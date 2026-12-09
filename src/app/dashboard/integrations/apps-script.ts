/** Google Apps Script the owner pastes into their spreadsheet to log leads (shown in the UI). */
export const APPS_SCRIPT = `// Replyline → Google Sheets. Extensions → Apps Script → paste → Deploy → New deployment
// → Web app, "Execute as: Me", "Who has access: Anyone" → copy the Web app URL into Replyline.
function doPost(e) {
  var body = JSON.parse(e.postData.contents);
  if (body.event !== "lead.created" && body.event !== "test") {
    return ContentService.createTextOutput("ignored");
  }
  var book = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = book.getSheetByName("Leads") || book.insertSheet("Leads");
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(["Received", "Name", "Contact", "Message", "Conversation"]);
  }
  var d = body.data || {};
  // A leading = + - @ would make Sheets run the text as a formula.
  var safe = function (v) { v = String(v || ""); return /^[=+\\-@]/.test(v) ? "'" + v : v; };
  sheet.appendRow([
    body.createdAt,
    safe(d.name || (body.event === "test" ? "Test" : "")),
    safe(d.contact),
    safe(d.note || d.message),
    d.conversationUrl || ""
  ]);
  return ContentService.createTextOutput("ok");
}`;
