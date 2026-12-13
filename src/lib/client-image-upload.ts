import { preserveJpegMetadata } from "@/lib/jpeg-metadata";

export interface UploadedPhotoDescriptor {
  filename: string;
  previewUrl: string;
  downloadUrl: string | null;
  storageKey: string | null;
}

export async function compressImageToJpegBlob(
  file: File,
  maxDim = 1500,
  quality = 0.78
): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const rawBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Canvas export failed"))),
      "image/jpeg",
      quality
    );
  });

  return preserveJpegMetadata(file, rawBlob);
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      typeof reader.result === "string"
        ? resolve(reader.result)
        : reject(new Error("Read failed"));
    reader.onerror = () => reject(new Error("Read failed"));
    reader.readAsDataURL(blob);
  });
}

export function stripFileExtension(name: string): string {
  return name.replace(/\.[^/.]+$/, "");
}

export async function uploadImagesWithR2OrFallback(params: {
  targetId: string;
  folderPrefix: "shoots" | "albums";
  files: File[];
  onProgress?: (current: number, total: number) => void;
}): Promise<{
  items: UploadedPhotoDescriptor[];
  usedR2: boolean;
}> {
  const imageFiles = params.files
    .filter((f) => f.type.startsWith("image/"))
    .slice(0, 60);

  if (imageFiles.length === 0) {
    return { items: [], usedR2: false };
  }

  let presignedList: Array<{
    uploadUrl: string;
    publicUrl: string;
    key: string;
    originalFilename: string;
  }> = [];
  let r2Available = false;

  try {
    const presignRes = await fetch("/api/proofing/r2-presign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetId: params.targetId,
        folderPrefix: params.folderPrefix,
        files: imageFiles.map((f) => ({
          filename: f.name,
          contentType: "image/jpeg",
        })),
      }),
    });
    if (presignRes.ok) {
      const json = (await presignRes.json()) as {
        configured?: boolean;
        uploads?: typeof presignedList;
      };
      if (json.configured && Array.isArray(json.uploads)) {
        r2Available = true;
        presignedList = json.uploads;
      }
    }
  } catch {
    r2Available = false;
  }

  const items: UploadedPhotoDescriptor[] = [];

  for (let i = 0; i < imageFiles.length; i++) {
    const file = imageFiles[i];
    params.onProgress?.(i + 1, imageFiles.length);
    const blob = await compressImageToJpegBlob(file);
    const filename = stripFileExtension(file.name) || `IMG_${i + 1}`;
    const signed = r2Available ? presignedList[i] : undefined;

    if (signed) {
      const putRes = await fetch(signed.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": "image/jpeg" },
        body: blob,
      });
      if (!putRes.ok) {
        throw new Error(`Помилка завантаження в R2 (${putRes.status})`);
      }
      items.push({
        filename,
        previewUrl: signed.publicUrl,
        downloadUrl: signed.publicUrl,
        storageKey: signed.key,
      });
    } else {
      const dataUrl = await blobToDataUrl(blob);
      items.push({
        filename,
        previewUrl: dataUrl,
        downloadUrl: null,
        storageKey: null,
      });
    }
  }

  return { items, usedR2: r2Available };
}
