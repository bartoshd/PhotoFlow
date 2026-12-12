import ExcelJS from "exceljs";

export interface AlbumStudentExportRow {
  index: number;
  name: string;
  bookCaption: string;
  pinCode: string;
  statusLabel: string;
  coverFilenames: string;
  spreadFilenames: string;
  retouchFilenames: string;
  printFilenames: string;
  commonLikesCount: number;
  parentComment: string;
  parentContact: string;
  personalLink: string;
}

export interface AlbumCommonExportRow {
  rank: number;
  filename: string;
  likesCount: number;
  likedByStudents: string;
  comments: string;
  downloadUrl: string;
}

export async function buildAlbumWorkbookBuffer(params: {
  projectTitle: string;
  schoolName?: string | null;
  className?: string | null;
  students: AlbumStudentExportRow[];
  commonPhotos: AlbumCommonExportRow[];
}): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "PhotoFlow Studio";
  workbook.created = new Date();

  const sheetStudents = workbook.addWorksheet("Учні та верстка", {
    views: [{ state: "frozen", ySplit: 1 }],
  });

  sheetStudents.columns = [
    { header: "№", key: "index", width: 6 },
    { header: "Учень (у списку)", key: "name", width: 24 },
    { header: "ПІБ у книгу (перевірено)", key: "bookCaption", width: 28 },
    { header: "PIN", key: "pinCode", width: 10 },
    { header: "Статус", key: "statusLabel", width: 16 },
    { header: "У віньєтку (COVER)", key: "coverFilenames", width: 24 },
    { header: "У розворот (SPREAD)", key: "spreadFilenames", width: 26 },
    { header: "На ретуш (RETOUCH)", key: "retouchFilenames", width: 26 },
    { header: "У друк (PRINT)", key: "printFilenames", width: 24 },
    { header: "Лайків спільних", key: "commonLikesCount", width: 15 },
    { header: "Коментар батьків", key: "parentComment", width: 32 },
    { header: "Батьки / Контакт", key: "parentContact", width: 24 },
    { header: "Персональне посилання", key: "personalLink", width: 42 },
  ];

  const headerRow = sheetStudents.getRow(1);
  headerRow.font = { bold: true, color: { argb: "FF1F1A17" } };
  headerRow.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFFFF0E5" },
  };
  headerRow.height = 24;

  for (const row of params.students) {
    const r = sheetStudents.addRow(row);
    r.alignment = { vertical: "top", wrapText: true };
  }

  const sheetCommon = workbook.addWorksheet("Рейтинг спільних фото", {
    views: [{ state: "frozen", ySplit: 1 }],
  });

  sheetCommon.columns = [
    { header: "Рейтинг", key: "rank", width: 10 },
    { header: "Файл", key: "filename", width: 26 },
    { header: "Голосів (❤️)", key: "likesCount", width: 14 },
    { header: "Хто проголосував", key: "likedByStudents", width: 45 },
    { header: "Коментарі до кадру", key: "comments", width: 34 },
    { header: "Посилання", key: "downloadUrl", width: 42 },
  ];

  const commonHeader = sheetCommon.getRow(1);
  commonHeader.font = { bold: true, color: { argb: "FF1F1A17" } };
  commonHeader.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFFFF0E5" },
  };
  commonHeader.height = 24;

  for (const row of params.commonPhotos) {
    const r = sheetCommon.addRow(row);
    r.alignment = { vertical: "top", wrapText: true };
  }

  const sheetMeta = workbook.addWorksheet("Інформація");
  sheetMeta.columns = [
    { header: "Поле", key: "key", width: 28 },
    { header: "Значення", key: "value", width: 48 },
  ];
  sheetMeta.addRow({ key: "Проєкт", value: params.projectTitle });
  if (params.schoolName) {
    sheetMeta.addRow({ key: "Школа / заклад", value: params.schoolName });
  }
  if (params.className) {
    sheetMeta.addRow({ key: "Клас / група", value: params.className });
  }
  sheetMeta.addRow({ key: "Учнів у класі", value: params.students.length });
  sheetMeta.addRow({
    key: "Спільних фото",
    value: params.commonPhotos.length,
  });

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}
