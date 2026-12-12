export function buildGoogleAppsScriptTemplate(appUrl: string, secret: string): string {
  const endpoint = `${appUrl.replace(/\/+$/, "")}/api/integrations/google-sheets`;
  return `// PhotoFlow 2-Way Google Sheets Bridge
// 1. Вставте цей код у Google Таблицю: Розширення -> Apps Script -> Зберегти
// 2. Оновіть сторінку таблиці, вгорі з'явиться меню «PhotoFlow»
// 3. Натисніть «PhotoFlow -> Увімкнути авто-синхронізацію»
// 4. Натисніть «Розгорнути -> Нове розгортання -> Веб-додаток» (Усі користувачі) і вставте URL у PhotoFlow

const PHOTOFLOW_ENDPOINT = ${JSON.stringify(endpoint)};
const PHOTOFLOW_SECRET = ${JSON.stringify(secret)};
const SHEET_NAME = "PhotoFlow Clients";

const HEADERS = [
  "__photoflow_id",
  "Ім’я",
  "Тип (B2C/B2B)",
  "Компанія",
  "Телефон",
  "WhatsApp",
  "Email",
  "Telegram",
  "Instagram",
  "Facebook",
  "Мова",
  "Теги",
  "Зйомок",
  "LTV",
  "Нотатки",
  "__updated_at"
];

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("PhotoFlow")
    .addItem("Повна синхронізація зараз", "fullSyncWithPhotoFlow")
    .addItem("Підготувати заголовки аркуша", "ensureSheetSetup")
    .addItem("Увімкнути авто-синхронізацію (onEdit)", "installPhotoFlowTrigger")
    .addToUi();
}

function ensureSheetSetup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
  }
  const range = sheet.getRange(1, 1, 1, HEADERS.length);
  range.setValues([HEADERS]);
  range.setFontWeight("bold");
  range.setBackground("#18181b");
  range.setFontColor("#ffffff");
  sheet.setFrozenRows(1);
  return sheet;
}

function installPhotoFlowTrigger() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const triggers = ScriptApp.getProjectTriggers();
  for (const t of triggers) {
    if (t.getHandlerFunction() === "syncRowOnEdit") {
      ScriptApp.deleteTrigger(t);
    }
  }
  ScriptApp.newTrigger("syncRowOnEdit").forSpreadsheet(ss).onEdit().create();
  ensureSheetSetup();
  SpreadsheetApp.getUi().alert("Готово! Автоматична 2-стороння синхронізація увімкнена.");
}

function rowArrayToPayload(values) {
  return {
    photoflowId: String(values[0] || "").trim(),
    name: String(values[1] || "").trim(),
    type: String(values[2] || "B2C").trim(),
    companyName: String(values[3] || "").trim(),
    phone: String(values[4] || "").trim(),
    whatsapp: String(values[5] || "").trim(),
    email: String(values[6] || "").trim(),
    telegram: String(values[7] || "").trim(),
    instagram: String(values[8] || "").trim(),
    facebook: String(values[9] || "").trim(),
    language: String(values[10] || "").trim(),
    tags: String(values[11] || "").trim(),
    notes: String(values[14] || "").trim(),
    updatedAt: String(values[15] || "").trim()
  };
}

function payloadToRowArray(row) {
  return [
    row.photoflowId || "",
    row.name || "",
    row.type || "B2C",
    row.companyName || "",
    row.phone || "",
    row.whatsapp || "",
    row.email || "",
    row.telegram || "",
    row.instagram || "",
    row.facebook || "",
    row.language || "",
    row.tags || "",
    Number(row.shootsCount || 0),
    row.ltv || "0 €",
    row.notes || "",
    row.updatedAt || new Date().toISOString()
  ];
}

function syncRowOnEdit(e) {
  if (!e || !e.range) return;
  const sheet = e.range.getSheet();
  if (sheet.getName() !== SHEET_NAME) return;
  const rowNum = e.range.getRow();
  if (rowNum <= 1) return;

  const values = sheet.getRange(rowNum, 1, 1, HEADERS.length).getValues()[0];
  const payload = rowArrayToPayload(values);
  if (!payload.name) return;

  const res = UrlFetchApp.fetch(PHOTOFLOW_ENDPOINT, {
    method: "post",
    contentType: "application/json",
    headers: { "X-PhotoFlow-Sheets-Secret": PHOTOFLOW_SECRET },
    payload: JSON.stringify({ action: "upsert_from_sheet", row: payload }),
    muteHttpExceptions: true
  });

  if (res.getResponseCode() === 200) {
    const data = JSON.parse(res.getContentText());
    if (data.ok && data.row) {
      sheet.getRange(rowNum, 1, 1, HEADERS.length).setValues([payloadToRowArray(data.row)]);
    }
  }
}

function fullSyncWithPhotoFlow() {
  const sheet = ensureSheetSetup();
  const lastRow = sheet.getLastRow();
  const existingRows = lastRow > 1
    ? sheet.getRange(2, 1, lastRow - 1, HEADERS.length).getValues().map(rowArrayToPayload).filter(r => r.name)
    : [];

  const res = UrlFetchApp.fetch(PHOTOFLOW_ENDPOINT, {
    method: "post",
    contentType: "application/json",
    headers: { "X-PhotoFlow-Sheets-Secret": PHOTOFLOW_SECRET },
    payload: JSON.stringify({ action: "batch_sync", rows: existingRows }),
    muteHttpExceptions: true
  });

  const data = JSON.parse(res.getContentText());
  if (!data.ok) {
    SpreadsheetApp.getUi().alert("Помилка синхронізації: " + (data.error || res.getResponseCode()));
    return;
  }

  const output = (data.rows || []).map(payloadToRowArray);
  if (lastRow > 1) {
    sheet.getRange(2, 1, lastRow - 1, HEADERS.length).clearContent();
  }
  if (output.length > 0) {
    sheet.getRange(2, 1, output.length, HEADERS.length).setValues(output);
  }
  SpreadsheetApp.getUi().alert("Синхронізовано клієнтів: " + output.length);
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const payload = JSON.parse(e.postData.contents || "{}");
    if (payload.secret !== PHOTOFLOW_SECRET) {
      return ContentService.createTextOutput(JSON.stringify({ ok: false, error: "Unauthorized" }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    const sheet = ensureSheetSetup();
    if (payload.action === "replace_all" && Array.isArray(payload.rows)) {
      const lastRow = sheet.getLastRow();
      if (lastRow > 1) {
        sheet.getRange(2, 1, lastRow - 1, HEADERS.length).clearContent();
      }
      const values = payload.rows.map(payloadToRowArray);
      if (values.length > 0) {
        sheet.getRange(2, 1, values.length, HEADERS.length).setValues(values);
      }
      return ContentService.createTextOutput(JSON.stringify({ ok: true, count: values.length }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (payload.action === "upsert_row" && payload.row) {
      const targetId = String(payload.row.photoflowId || "");
      const lastRow = sheet.getLastRow();
      const values = payloadToRowArray(payload.row);
      let foundRow = -1;
      if (lastRow > 1 && targetId) {
        const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
        for (let i = 0; i < ids.length; i++) {
          if (String(ids[i][0]) === targetId) {
            foundRow = i + 2;
            break;
          }
        }
      }
      if (foundRow > 0) {
        sheet.getRange(foundRow, 1, 1, HEADERS.length).setValues([values]);
      } else {
        sheet.appendRow(values);
      }
      return ContentService.createTextOutput(JSON.stringify({ ok: true }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: "Unknown action" }))
      .setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}
`;
}
