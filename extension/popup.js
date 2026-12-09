import { api, ApiError, getSettings } from "./lib/api.js";
import { extractPage } from "./lib/extract.js";

const MAX_CHARS = 200_000;
const MIN_CHARS = 20;

const $ = (/** @type {string} */ id) => /** @type {HTMLElement} */ (document.getElementById(id));

/** Shows one of the popup's screens and hides the others. */
function show(/** @type {string} */ id) {
  for (const screen of ["loading", "setup", "save", "done", "failed"]) {
    $(screen).hidden = screen !== id;
  }
}

function fail(/** @type {string} */ message, { settings = false } = {}) {
  $("failed-text").textContent = message;
  /** @type {HTMLElement} */ ($("failed").querySelector("[data-open-settings]")).hidden = !settings;
  show("failed");
}

const words = (/** @type {string} */ text) => text.split(/\s+/).filter(Boolean).length;
const formatWords = (/** @type {number} */ n) =>
  `${n.toLocaleString("en-US")} ${n === 1 ? "word" : "words"}`;

for (const button of document.querySelectorAll("[data-open-settings]")) {
  button.addEventListener("click", () => chrome.runtime.openOptionsPage());
}

/**
 * The tab to read. Normally the active tab; `?tab=<id>` lets the popup be opened as a page for
 * a specific tab (used by the end-to-end test).
 */
async function targetTab() {
  const id = Number(new URLSearchParams(location.search).get("tab"));
  if (id) return chrome.tabs.get(id);
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

async function readPage(/** @type {number} */ tabId) {
  const [result] = await chrome.scripting.executeScript({
    target: { tabId },
    func: extractPage,
    args: [MAX_CHARS],
  });
  return /** @type {ReturnType<typeof extractPage>} */ (result.result);
}

async function main() {
  const settings = await getSettings();
  if (!settings.apiKey) {
    show("setup");
    return;
  }

  const tab = await targetTab();
  if (!tab?.id || !/^https?:/.test(tab.url ?? "")) {
    fail("Chrome doesn't let extensions read this page. Open a website and try again.");
    return;
  }

  let page;
  let status;
  try {
    [page, status] = await Promise.all([
      readPage(tab.id),
      api(settings, `/api/extension/status?url=${encodeURIComponent(tab.url ?? "")}`),
    ]);
  } catch (error) {
    if (error instanceof ApiError) {
      fail(error.message, { settings: error.code === "unauthorized" || error.code === "network" });
    } else {
      fail("Chrome doesn't let extensions read this page. Open a website and try again.");
    }
    return;
  }

  // Header: where the page goes.
  $("target").textContent =
    `Adding to ${status.assistant.name} · ${status.documents.count} of ` +
    `${status.documents.limit} documents (${status.plan.name})`;

  if (status.page) {
    const added = new Date(status.page.updatedAt).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
    $("existing").textContent =
      `This page is already in your knowledge base (saved ${added}). ` +
      "Adding it again replaces the old copy.";
    $("existing").hidden = false;
    $("submit").textContent = "Update in knowledge base";
  }

  const atLimit = !status.page && status.documents.count >= status.documents.limit;
  if (atLimit) {
    const notice = $("limit");
    notice.replaceChildren(
      `Your plan allows ${status.documents.limit} documents and they're all used. ` +
        "Delete one or ",
    );
    const upgrade = document.createElement("a");
    upgrade.href = status.links.billing;
    upgrade.target = "_blank";
    upgrade.rel = "noopener";
    upgrade.textContent = "upgrade to Pro";
    notice.append(upgrade, ".");
    notice.hidden = false;
  }

  /** @type {HTMLInputElement} */ ($("title")).value = page.title;

  // Whole page or selected text.
  const radios = /** @type {NodeListOf<HTMLInputElement>} */ (
    document.querySelectorAll('input[name="scope"]')
  );
  $("scope-page").textContent = `Whole page (${formatWords(words(page.text))})`;
  $("scope-selection").textContent = `Selected text (${formatWords(words(page.selection))})`;
  $("scope").hidden = page.selection.length < MIN_CHARS;
  const useSelection = page.selection.length >= MIN_CHARS;
  radios.forEach(
    (radio) => (radio.checked = radio.value === (useSelection ? "selection" : "page")),
  );

  const chosenText = () =>
    [...radios].find((radio) => radio.checked)?.value === "selection" ? page.selection : page.text;

  const refresh = () => {
    const text = chosenText();
    $("preview").textContent = text ? text.slice(0, 1500) + (text.length > 1500 ? "…" : "") : "";
    const tooShort = text.length < MIN_CHARS;
    const error = $("save-error");
    if (tooShort) {
      error.textContent = "There's almost no text here to add.";
      error.hidden = false;
    } else {
      error.hidden = true;
    }
    /** @type {HTMLButtonElement} */ ($("submit")).disabled = tooShort || atLimit;
  };
  radios.forEach((radio) => radio.addEventListener("change", refresh));
  refresh();
  show("save");

  $("save").addEventListener("submit", async (event) => {
    event.preventDefault();
    const submit = /** @type {HTMLButtonElement} */ ($("submit"));
    const label = submit.textContent;
    submit.disabled = true;
    submit.textContent = "Adding…";
    try {
      const result = await api(settings, "/api/extension/documents", {
        method: "POST",
        body: {
          title: /** @type {HTMLInputElement} */ ($("title")).value,
          url: tab.url,
          text: chosenText(),
        },
      });
      $("done-title").textContent = result.created
        ? "Added to the knowledge base"
        : "Updated in the knowledge base";
      $("done-text").textContent =
        `Your assistant can now answer from “${result.document.title}” ` +
        `(${result.sections} ${result.sections === 1 ? "section" : "sections"}).`;
      /** @type {HTMLAnchorElement} */ ($("done-link")).href = status.links.knowledge;
      show("done");
    } catch (error) {
      const message =
        error instanceof ApiError ? error.message : "Could not add the page. Try again.";
      $("save-error").textContent = message;
      $("save-error").hidden = false;
      submit.textContent = label;
      submit.disabled = false;
    }
  });
}

main().catch(() => fail("Something went wrong. Close the popup and try again."));
