/**
 * Reads the readable text of the current page. Chrome runs this function inside the page
 * (chrome.scripting.executeScript), so it must not use anything from outside its own body.
 *
 * What it keeps: the main content (<main>, [role=main] or a single <article>, else <body>), with
 * paragraph breaks and list markers. What it drops: menus, site header and footer, sidebars,
 * forms, buttons, scripts, media, and anything hidden (FAQ accordions are kept: both the
 * question on the toggle and the collapsed answer).
 *
 * @param {number} maxChars
 * @returns {{ title: string, url: string, text: string, selection: string }}
 */
export function extractPage(maxChars) {
  const ALWAYS_SKIP = new Set([
    "SCRIPT",
    "STYLE",
    "NOSCRIPT",
    "TEMPLATE",
    "SVG",
    "CANVAS",
    "IFRAME",
    "OBJECT",
    "EMBED",
    "VIDEO",
    "AUDIO",
    "IMG",
    "PICTURE",
    "MAP",
    "FORM",
    "SELECT",
    "INPUT",
    "TEXTAREA",
    "DIALOG",
    "NAV",
  ]);
  // Page chrome: skipped when reading the whole <body>, kept inside an article (an article's
  // own <header> usually holds its title).
  const CHROME = new Set(["HEADER", "FOOTER", "ASIDE"]);
  const CHROME_ROLES = new Set(["banner", "contentinfo", "complementary", "navigation", "search"]);
  const BLOCK = new Set([
    "ADDRESS",
    "ARTICLE",
    "BLOCKQUOTE",
    "DD",
    "DETAILS",
    "DIV",
    "DL",
    "DT",
    "FIGCAPTION",
    "FIGURE",
    "HR",
    "LI",
    "MAIN",
    "OL",
    "P",
    "PRE",
    "SECTION",
    "SUMMARY",
    "TABLE",
    "TR",
    "UL",
    "H1",
    "H2",
    "H3",
    "H4",
    "H5",
    "H6",
  ]);
  const PARAGRAPH = new Set([
    "P",
    "H1",
    "H2",
    "H3",
    "H4",
    "H5",
    "H6",
    "BLOCKQUOTE",
    "PRE",
    "TABLE",
  ]);

  const articles = document.querySelectorAll("article");
  let root =
    document.querySelector("main, [role=main]") ??
    (articles.length === 1 ? articles[0] : null) ??
    document.body;
  if (root !== document.body && (root.textContent ?? "").trim().length < 200) root = document.body;
  const wholeBody = root === document.body;

  /** @type {string[]} */
  const parts = [];
  let length = 0;

  /**
   * A collapsed accordion panel (an FAQ answer) is hidden but is exactly what a knowledge base
   * needs, so it counts as content when a toggle on the page controls it.
   *
   * @param {Element} el
   */
  function collapsedPanel(el) {
    return (
      Boolean(el.id) && document.querySelector(`[aria-controls~="${CSS.escape(el.id)}"]`) !== null
    );
  }

  /** @param {Element} el */
  function hidden(el) {
    if (el.hasAttribute("hidden") || el.getAttribute("aria-hidden") === "true") return true;
    const style = getComputedStyle(el);
    return style.display === "none" || style.visibility === "hidden";
  }

  /** @param {Node} node */
  function walk(node) {
    if (length > maxChars) return;
    if (node.nodeType === Node.TEXT_NODE) {
      const text = (node.nodeValue ?? "").replace(/\s+/g, " ");
      if (text.trim()) {
        parts.push(text);
        length += text.length;
      }
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = /** @type {Element} */ (node);
    const tag = el.tagName.toUpperCase();
    if (ALWAYS_SKIP.has(tag) || el.getAttribute("role") === "navigation") return;
    // Buttons are mostly "Add to cart"-style noise, but an accordion toggle holds the question.
    if (tag === "BUTTON" && !el.hasAttribute("aria-expanded")) return;
    if (wholeBody && (CHROME.has(tag) || CHROME_ROLES.has(el.getAttribute("role") ?? ""))) return;
    if (hidden(el) && !collapsedPanel(el)) return;

    if (tag === "BR") {
      parts.push("\n");
      return;
    }
    if (tag === "PRE") {
      const text = el.textContent ?? "";
      parts.push("\n\n", text, "\n\n");
      length += text.length;
      return;
    }
    const block = BLOCK.has(tag);
    if (block) parts.push(PARAGRAPH.has(tag) ? "\n\n" : "\n");
    if (tag === "LI") parts.push("- ");
    if (tag === "TD" || tag === "TH") parts.push(" ");
    for (const child of el.childNodes) walk(child);
    if (block) parts.push(PARAGRAPH.has(tag) ? "\n\n" : "\n");
  }

  walk(root);

  const text = parts
    .join("")
    .replace(/[ \t ]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, maxChars);

  const heading = document.querySelector("h1")?.textContent?.trim() ?? "";
  const title = (document.title.trim() || heading || location.hostname).slice(0, 200);
  const selection = (window.getSelection()?.toString() ?? "").trim().slice(0, maxChars);

  return { title, url: location.href, text, selection };
}
