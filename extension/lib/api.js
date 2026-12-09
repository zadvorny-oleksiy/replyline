import { DEFAULT_SERVER_URL } from "../config.js";

/** @typedef {{ serverUrl: string, apiKey: string }} Settings */

/** @returns {Promise<Settings>} */
export async function getSettings() {
  const stored = await chrome.storage.local.get(["serverUrl", "apiKey"]);
  return {
    serverUrl: typeof stored.serverUrl === "string" ? stored.serverUrl : DEFAULT_SERVER_URL,
    apiKey: typeof stored.apiKey === "string" ? stored.apiKey : "",
  };
}

/** @param {Settings} settings */
export async function saveSettings(settings) {
  await chrome.storage.local.set(settings);
}

export async function forgetKey() {
  await chrome.storage.local.remove("apiKey");
}

export class ApiError extends Error {
  /**
   * @param {string} code
   * @param {string} message
   * @param {number} status
   */
  constructor(code, message, status) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

/**
 * Calls the Replyline extension API with the saved key.
 *
 * @param {Settings} settings
 * @param {string} path
 * @param {{ method?: string, body?: unknown }} [options]
 */
export async function api(settings, path, options = {}) {
  const headers = { Authorization: `Bearer ${settings.apiKey}` };
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  let response;
  try {
    response = await fetch(settings.serverUrl + path, {
      method: options.method ?? "GET",
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new ApiError(
      "network",
      `Can't reach ${new URL(settings.serverUrl).host}. Check the address in the extension settings.`,
      0,
    );
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(
      data?.error?.code ?? "server_error",
      data?.error?.message ?? `Replyline answered with an error (${response.status}). Try again.`,
      response.status,
    );
  }
  return data;
}
