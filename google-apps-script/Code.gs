const SHEET_NAME = "DATA";
const CELL_ADDRESS = "A1";

function doGet(event) {
  const sheet = getDataSheet_();
  const raw = sheet.getRange(CELL_ADDRESS).getValue();
  const fallback = JSON.stringify({ employees: [], shifts: [], schedules: [] });
  const json = raw || fallback;
  const callback = event && event.parameter && event.parameter.callback;

  if (callback) {
    return ContentService
      .createTextOutput(callback + "(" + json + ");")
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }

  return jsonOutput_(json);
}

function doPost(event) {
  const body = event && event.postData && event.postData.contents ? event.postData.contents : "";
  const data = JSON.parse(body);

  if (!Array.isArray(data.employees) || !Array.isArray(data.shifts)) {
    throw new Error("Nieprawidlowy format danych");
  }
  if (!Array.isArray(data.schedules)) data.schedules = [];

  const sheet = getDataSheet_();
  sheet.getRange(CELL_ADDRESS).setValue(JSON.stringify(data));
  sheet.getRange("A2").setValue("Ostatni zapis");
  sheet.getRange("B2").setValue(new Date());

  return jsonOutput_(JSON.stringify({ ok: true }));
}

function getDataSheet_() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = spreadsheet.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = spreadsheet.insertSheet(SHEET_NAME);
    sheet.hideSheet();
  }
  return sheet;
}

function jsonOutput_(text) {
  return ContentService
    .createTextOutput(text)
    .setMimeType(ContentService.MimeType.JSON);
}
