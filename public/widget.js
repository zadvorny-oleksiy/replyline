/*!
 * Replyline chat widget loader.
 * Usage: <script src="https://YOUR-REPLYLINE-HOST/widget.js" data-assistant="ASSISTANT_ID" defer></script>
 * Adds a chat button in the bottom-right corner; the chat itself runs in an iframe.
 */
(function () {
  "use strict";
  var script = document.currentScript;
  if (!script) return;
  var assistantId = script.getAttribute("data-assistant");
  if (!assistantId || !/^[0-9a-f-]{36}$/i.test(assistantId)) {
    console.warn("[Replyline] data-assistant is missing or invalid.");
    return;
  }
  if (window.__replylineLoaded) return;
  window.__replylineLoaded = true;

  var origin = new URL(script.src).origin;
  var color = "#2563eb";
  var open = false;

  var root = document.createElement("div");
  root.setAttribute("data-replyline", "");
  root.style.cssText =
    "position:fixed;right:20px;bottom:20px;z-index:2147483000;font-family:system-ui,sans-serif;";

  var frame = document.createElement("iframe");
  frame.title = "Chat";
  frame.src = origin + "/embed/" + assistantId;
  frame.setAttribute("allow", "clipboard-write");
  frame.style.cssText =
    "display:none;width:380px;height:600px;max-width:calc(100vw - 40px);max-height:calc(100vh - 110px);" +
    "border:0;border-radius:16px;box-shadow:0 12px 40px rgba(0,0,0,.18);margin-bottom:12px;background:#fff;";

  var button = document.createElement("button");
  button.type = "button";
  button.setAttribute("aria-label", "Open chat");
  button.setAttribute("aria-expanded", "false");
  button.style.cssText =
    "display:block;margin-left:auto;width:56px;height:56px;border-radius:50%;border:0;cursor:pointer;" +
    "box-shadow:0 6px 20px rgba(0,0,0,.2);color:#fff;background:" +
    color +
    ";";
  var chatIcon =
    '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>';
  var closeIcon =
    '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>';
  button.innerHTML = chatIcon;

  function setOpen(value) {
    open = value;
    frame.style.display = open ? "block" : "none";
    button.innerHTML = open ? closeIcon : chatIcon;
    button.setAttribute("aria-label", open ? "Close chat" : "Open chat");
    button.setAttribute("aria-expanded", String(open));
  }

  button.addEventListener("click", function () {
    setOpen(!open);
  });

  window.addEventListener("message", function (event) {
    if (event.origin !== origin || !event.data || event.data.type !== "replyline:close") return;
    setOpen(false);
    button.focus();
  });

  fetch(origin + "/api/widget/" + assistantId + "/config")
    .then(function (r) {
      return r.ok ? r.json() : null;
    })
    .then(function (config) {
      if (config && /^#[0-9a-f]{6}$/i.test(config.accentColor)) {
        button.style.background = config.accentColor;
        var n = parseInt(config.accentColor.slice(1), 16);
        var lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
        button.style.color = lum > 0.6 ? "#111827" : "#fff";
      }
    })
    .catch(function () {});

  root.appendChild(frame);
  root.appendChild(button);
  (document.body || document.documentElement).appendChild(root);
})();
