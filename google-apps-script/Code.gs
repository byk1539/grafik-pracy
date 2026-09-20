const SHEET_NAME = "DATA";
const LEGACY_CELL_ADDRESS = "A1";
const CHUNK_MARKER = "__GRAFIK_DATA_CHUNKS_V2__";
const CHUNK_START_ROW = 4;
const CHUNK_SIZE = 45000;

function doGet(event) {
  const sheet = getDataSheet_();
  const raw = readData_(sheet);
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
  const data = parsePostData_(event);

  if (!Array.isArray(data.employees) || !Array.isArray(data.shifts)) {
    throw new Error("Nieprawidlowy format danych");
  }
  if (!Array.isArray(data.schedules)) data.schedules = [];

  const sheet = getDataSheet_();
  writeData_(sheet, JSON.stringify(data));
  sheet.getRange("A2").setValue("Ostatni zapis");
  sheet.getRange("B2").setValue(new Date());

  return jsonOutput_(JSON.stringify({ ok: true }));
}

function readData_(sheet) {
  const firstCell = sheet.getRange(LEGACY_CELL_ADDRESS).getValue();
  if (firstCell !== CHUNK_MARKER) return firstCell;

  const lastRow = sheet.getLastRow();
  if (lastRow < CHUNK_START_ROW) return "";

  return sheet
    .getRange(CHUNK_START_ROW, 1, lastRow - CHUNK_START_ROW + 1, 1)
    .getValues()
    .flat()
    .join("");
}

function writeData_(sheet, json) {
  const chunks = [];
  for (let index = 0; index < json.length; index += CHUNK_SIZE) {
    chunks.push([json.slice(index, index + CHUNK_SIZE)]);
  }

  const rowsNeeded = Math.max(CHUNK_START_ROW + chunks.length - 1, 4);
  if (sheet.getMaxRows() < rowsNeeded) {
    sheet.insertRowsAfter(sheet.getMaxRows(), rowsNeeded - sheet.getMaxRows());
  }

  sheet.getRange("A:A").clearContent();
  sheet.getRange(LEGACY_CELL_ADDRESS).setValue(CHUNK_MARKER);
  sheet.getRange("A3").setValue("Dane aplikacji - nie edytowac recznie");
  if (chunks.length) {
    sheet.getRange(CHUNK_START_ROW, 1, chunks.length, 1).setNumberFormat("@");
    sheet.getRange(CHUNK_START_ROW, 1, chunks.length, 1).setValues(chunks);
  }
}

function parsePostData_(event) {
  if (event && event.parameter && event.parameter.payload) {
    return JSON.parse(event.parameter.payload);
  }

  const body = event && event.postData && event.postData.contents ? event.postData.contents : "";
  if (body.indexOf("payload=") === 0) {
    const payload = body.replace(/^payload=/, "").replace(/\+/g, " ");
    return JSON.parse(decodeURIComponent(payload));
  }

  return JSON.parse(body);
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
