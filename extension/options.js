import { api, ApiError, forgetKey, getSettings, saveSettings } from "./lib/api.js";
import { API_KEY_PATTERN, normalizeServerUrl } from "./lib/server-url.js";

const $ = (/** @type {string} */ id) => /** @type {HTMLElement} */ (document.getElementById(id));
const server = /** @type {HTMLInputElement} */ ($("server"));
const key = /** @type {HTMLInputElement} */ ($("key"));

function showConnected(/** @type {string} */ name, /** @type {string} */ serverUrl) {
  $("connected-text").textContent = `Connected to ${name} on ${new URL(serverUrl).host}.`;
  $("connected").hidden = false;
  $("connect").hidden = true;
}

function showForm(/** @type {string} */ error = "") {
  $("connected").hidden = true;
  $("connect").hidden = false;
  $("error").textContent = error;
  $("error").hidden = !error;
}

async function init() {
  const settings = await getSettings();
  server.value = settings.serverUrl;
  if (!settings.apiKey) return showForm();
  try {
    const status = await api(settings, "/api/extension/status");
    showConnected(status.assistant.name, settings.serverUrl);
  } catch (error) {
    showForm(error instanceof ApiError ? error.message : "Could not check the connection.");
  }
}

$("connect").addEventListener("submit", async (event) => {
  event.preventDefault();
  let serverUrl;
  try {
    serverUrl = normalizeServerUrl(server.value);
  } catch (error) {
    return showForm(error instanceof Error ? error.message : "Check the address.");
  }
  const apiKey = key.value.trim();
  if (!API_KEY_PATTERN.test(apiKey)) {
    return showForm("That doesn't look like a Replyline extension key. It starts with rlk_.");
  }

  const submit = /** @type {HTMLButtonElement} */ ($("submit"));
  submit.disabled = true;
  submit.textContent = "Connecting…";
  try {
    const status = await api({ serverUrl, apiKey }, "/api/extension/status");
    await saveSettings({ serverUrl, apiKey });
    key.value = "";
    server.value = serverUrl;
    showConnected(status.assistant.name, serverUrl);
  } catch (error) {
    showForm(error instanceof ApiError ? error.message : "Could not connect. Try again.");
  } finally {
    submit.disabled = false;
    submit.textContent = "Connect";
  }
});

$("disconnect").addEventListener("click", async () => {
  await forgetKey();
  showForm();
});

init();
