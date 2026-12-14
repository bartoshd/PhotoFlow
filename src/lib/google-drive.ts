import { compareFilenamesNatural } from "@/lib/utils";

export interface DriveGalleryFile {
  id: string;
  filename: string;
  previewUrl: string;
  downloadUrl: string;
}

const IMAGE_EXT_RE = /\.(jpe?g|png|webp|heic|gif)$/i;

export function extractGoogleDriveFolderId(urlOrId: string): string | null {
  const trimmed = urlOrId.trim();
  if (!trimmed) return null;
  if (/^[a-zA-Z0-9_-]{18,64}$/.test(trimmed)) {
    return trimmed;
  }
  const folderMatch = trimmed.match(/\/folders\/([a-zA-Z0-9_-]+)/i);
  if (folderMatch?.[1]) return folderMatch[1];

  const idMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/i);
  if (idMatch?.[1]) return idMatch[1];

  return null;
}

function stripExt(name: string): string {
  return name.replace(/\.[^/.]+$/, "");
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function buildDriveFileUrls(id: string, rawName: string): DriveGalleryFile {
  return {
    id,
    filename: stripExt(rawName.trim()) || id,
    previewUrl: `https://drive.google.com/thumbnail?id=${encodeURIComponent(id)}&sz=w1600`,
    downloadUrl: `https://drive.google.com/uc?export=download&id=${encodeURIComponent(id)}`,
  };
}

async function fetchViaDriveApi(
  folderId: string,
  apiKey: string
): Promise<DriveGalleryFile[]> {
  const files: DriveGalleryFile[] = [];
  let pageToken = "";

  for (let page = 0; page < 5; page++) {
    const q = encodeURIComponent(
      `'${folderId}' in parents and trashed = false and mimeType contains 'image/'`
    );
    const url =
      `https://www.googleapis.com/drive/v3/files?q=${q}` +
      `&fields=nextPageToken,files(id,name,mimeType)` +
      `&pageSize=200&orderBy=name&key=${encodeURIComponent(apiKey)}` +
      (pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : "");

    const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
    if (!res.ok) {
      throw new Error(`Google Drive API error (${res.status})`);
    }
    const json = (await res.json()) as {
      nextPageToken?: string;
      files?: Array<{ id?: string; name?: string }>;
    };
    for (const f of json.files ?? []) {
      if (f.id && f.name) {
        files.push(buildDriveFileUrls(f.id, f.name));
      }
    }
    if (!json.nextPageToken) break;
    pageToken = json.nextPageToken;
  }

  return files.sort((a, b) => compareFilenamesNatural(a.filename, b.filename));
}

async function fetchViaPublicFolderHtml(
  folderId: string
): Promise<DriveGalleryFile[]> {
  const url = `https://drive.google.com/embeddedfolderview?id=${encodeURIComponent(folderId)}#list`;
  const res = await fetch(url, {
    headers: {
      "User-Agent": "Mozilla/5.0 (compatible; PhotoFlowBot/1.0)",
      Accept: "text/html",
    },
    signal: AbortSignal.timeout(15000),
  });

  if (!res.ok) {
    throw new Error(
      "Не вдалося відкрити папку Google Drive. Перевірте, що доступ встановлено як «Усі, хто має посилання»."
    );
  }

  const html = await res.text();
  if (
    /accounts\.google\.com\/ServiceLogin/i.test(html) ||
    /g-recaptcha|unusual traffic/i.test(html)
  ) {
    throw new Error(
      "Google Drive вимагає авторизацію або перевірку доступу. Переконайтесь, що папка відкрита публічно, або додайте GOOGLE_DRIVE_API_KEY у Vercel."
    );
  }

  const filesById = new Map<string, DriveGalleryFile>();

  // Pattern 1: entry-<id> block with flip-entry-title
  const entryRegex =
    /id="entry-([a-zA-Z0-9_-]{15,})"[\s\S]{0,1200}?class="flip-entry-title"[^>]*>([^<]+)</gi;
  for (const match of html.matchAll(entryRegex)) {
    const id = match[1];
    const name = decodeHtmlEntities(match[2] ?? "").trim();
    if (id && name && IMAGE_EXT_RE.test(name) && !filesById.has(id)) {
      filesById.set(id, buildDriveFileUrls(id, name));
    }
  }

  // Pattern 2: /file/d/<id>/view ... title/text
  if (filesById.size === 0) {
    const linkRegex =
      /\/file\/d\/([a-zA-Z0-9_-]{15,})\/[^"']*["'][^>]*>([^<]{2,140})</gi;
    for (const match of html.matchAll(linkRegex)) {
      const id = match[1];
      const name = decodeHtmlEntities(match[2] ?? "").trim();
      if (id && name && IMAGE_EXT_RE.test(name) && !filesById.has(id)) {
        filesById.set(id, buildDriveFileUrls(id, name));
      }
    }
  }

  return Array.from(filesById.values()).sort((a, b) =>
    compareFilenamesNatural(a.filename, b.filename)
  );
}

export async function listPublicDriveFolderImages(
  folderUrl: string
): Promise<DriveGalleryFile[]> {
  const folderId = extractGoogleDriveFolderId(folderUrl);
  if (!folderId) {
    throw new Error("Некоректне посилання на папку Google Drive.");
  }

  const apiKey =
    process.env.GOOGLE_DRIVE_API_KEY?.trim() ||
    process.env.GOOGLE_API_KEY?.trim();

  if (apiKey) {
    try {
      const apiFiles = await fetchViaDriveApi(folderId, apiKey);
      if (apiFiles.length > 0) return apiFiles;
    } catch {
      // fallback to public folder view if Drive API is not enabled on that key
    }
  }

  const htmlFiles = await fetchViaPublicFolderHtml(folderId);
  if (htmlFiles.length === 0) {
    throw new Error(
      "У папці не знайдено зображень або папка закрита. Встановіть доступ «Усі, хто має посилання» (Переглядач)."
    );
  }
  return htmlFiles;
}
