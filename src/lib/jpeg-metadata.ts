/**
 * Pure TypeScript JPEG header parser & metadata injector.
 * Copies IPTC (APP13), XMP (APP1), and EXIF (APP1 — with Orientation normalized to 1)
 * from the source JPEG into a canvas-compressed JPEG Blob so photographer copyright,
 * creator, and credit tags survive browser resizing.
 */

const MARKER_SOI = 0xd8;
const MARKER_EOI = 0xd9;
const MARKER_SOS = 0xda;
const MARKER_APP0 = 0xe0;
const MARKER_APP1 = 0xe1;
const MARKER_APP13 = 0xed;

function isJpeg(bytes: Uint8Array): boolean {
  return bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === MARKER_SOI;
}

function readUint16BE(bytes: Uint8Array, offset: number): number {
  return (bytes[offset] << 8) | bytes[offset + 1];
}

function writeUint16(bytes: Uint8Array, offset: number, value: number, littleEndian: boolean): void {
  if (littleEndian) {
    bytes[offset] = value & 0xff;
    bytes[offset + 1] = (value >> 8) & 0xff;
  } else {
    bytes[offset] = (value >> 8) & 0xff;
    bytes[offset + 1] = value & 0xff;
  }
}

function readUint16(bytes: Uint8Array, offset: number, littleEndian: boolean): number {
  return littleEndian
    ? bytes[offset] | (bytes[offset + 1] << 8)
    : (bytes[offset] << 8) | bytes[offset + 1];
}

function readUint32(bytes: Uint8Array, offset: number, littleEndian: boolean): number {
  const b0 = bytes[offset];
  const b1 = bytes[offset + 1];
  const b2 = bytes[offset + 2];
  const b3 = bytes[offset + 3];
  return littleEndian
    ? (b0 | (b1 << 8) | (b2 << 16) | (b3 << 24)) >>> 0
    : ((b0 << 24) | (b1 << 16) | (b2 << 8) | b3) >>> 0;
}

function matchesAsciiPrefix(bytes: Uint8Array, offset: number, ascii: string): boolean {
  if (offset + ascii.length > bytes.length) return false;
  for (let i = 0; i < ascii.length; i++) {
    if (bytes[offset + i] !== ascii.charCodeAt(i)) return false;
  }
  return true;
}

function normalizeExifOrientation(segment: Uint8Array): Uint8Array {
  // Segment layout: [0xFF, 0xE1, lenHi, lenLo, 'E','x','i','f',0,0, TIFF...]
  if (segment.length < 18 || !matchesAsciiPrefix(segment, 4, "Exif\0\0")) {
    return segment;
  }

  const copy = new Uint8Array(segment);
  const tiffStart = 10;
  const b0 = copy[tiffStart];
  const b1 = copy[tiffStart + 1];
  const littleEndian = b0 === 0x49 && b1 === 0x49;
  const bigEndian = b0 === 0x4d && b1 === 0x4d;
  if (!littleEndian && !bigEndian) return copy;

  if (readUint16(copy, tiffStart + 2, littleEndian) !== 42) {
    return copy;
  }

  const ifd0Offset = readUint32(copy, tiffStart + 4, littleEndian);
  const ifd0Start = tiffStart + ifd0Offset;
  if (ifd0Start + 2 > copy.length) return copy;

  const entryCount = readUint16(copy, ifd0Start, littleEndian);
  for (let i = 0; i < entryCount; i++) {
    const entryOffset = ifd0Start + 2 + i * 12;
    if (entryOffset + 12 > copy.length) break;
    const tag = readUint16(copy, entryOffset, littleEndian);
    const type = readUint16(copy, entryOffset + 2, littleEndian);
    const count = readUint32(copy, entryOffset + 4, littleEndian);
    // Tag 0x0112 = Orientation (SHORT, count 1). Canvas already baked pixels upright.
    if (tag === 0x0112 && type === 3 && count === 1) {
      writeUint16(copy, entryOffset + 8, 1, littleEndian);
    }
  }

  return copy;
}

function normalizeXmpOrientation(segment: Uint8Array): Uint8Array {
  const prefix = "http://ns.adobe.com/xap/1.0/\0";
  if (segment.length <= 4 + prefix.length || !matchesAsciiPrefix(segment, 4, prefix)) {
    return segment;
  }

  try {
    const decoder = new TextDecoder("utf-8", { fatal: false });
    const xmlBytes = segment.subarray(4 + prefix.length);
    const xml = decoder.decode(xmlBytes);
    if (!xml.includes("tiff:Orientation")) {
      return segment;
    }

    const updatedXml = xml
      .replace(/<tiff:Orientation>\s*[0-9]+\s*<\/tiff:Orientation>/g, "<tiff:Orientation>1</tiff:Orientation>")
      .replace(/tiff:Orientation="[^"]*"/g, 'tiff:Orientation="1"');

    if (updatedXml === xml) return segment;

    const encodedXml = new TextEncoder().encode(updatedXml);
    const prefixBytes = segment.subarray(4, 4 + prefix.length);
    const payloadLength = 2 + prefixBytes.length + encodedXml.length;
    if (payloadLength > 65535) return segment;

    const out = new Uint8Array(2 + payloadLength);
    out[0] = 0xff;
    out[1] = MARKER_APP1;
    out[2] = (payloadLength >> 8) & 0xff;
    out[3] = payloadLength & 0xff;
    out.set(prefixBytes, 4);
    out.set(encodedXml, 4 + prefixBytes.length);
    return out;
  } catch {
    return segment;
  }
}

function extractMetadataSegments(bytes: Uint8Array): Uint8Array[] {
  if (!isJpeg(bytes)) return [];
  const collected: Uint8Array[] = [];
  let offset = 2;

  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) break;
    while (offset + 1 < bytes.length && bytes[offset + 1] === 0xff) {
      offset++;
    }
    const fullStart = offset;
    offset++; // move to marker byte
    if (offset >= bytes.length) break;

    const marker = bytes[offset];
    offset++;

    if (marker === MARKER_SOS || marker === MARKER_EOI) break;
    if (marker === 0x00 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      continue;
    }

    if (offset + 2 > bytes.length) break;
    const segLen = readUint16BE(bytes, offset);
    if (segLen < 2 || offset + segLen > bytes.length) break;

    const fullEnd = offset + segLen;

    if (marker === MARKER_APP13) {
      // IPTC-IIM / Photoshop Information Resource Blocks (Copyright, By-line, Credit, etc.)
      collected.push(bytes.slice(fullStart, fullEnd));
    } else if (marker === MARKER_APP1) {
      const rawSeg = bytes.slice(fullStart, fullEnd);
      if (matchesAsciiPrefix(rawSeg, 4, "Exif\0\0")) {
        collected.push(normalizeExifOrientation(rawSeg));
      } else if (matchesAsciiPrefix(rawSeg, 4, "http://ns.adobe.com/xap/1.0/\0")) {
        collected.push(normalizeXmpOrientation(rawSeg));
      }
    }

    offset = fullEnd;
  }

  return collected;
}

function findInsertionOffset(compressedBytes: Uint8Array): number {
  const offset = 2; // immediately after 0xFF 0xD8 SOI
  if (
    offset + 4 <= compressedBytes.length &&
    compressedBytes[offset] === 0xff &&
    compressedBytes[offset + 1] === MARKER_APP0
  ) {
    const app0Len = readUint16BE(compressedBytes, offset + 2);
    if (app0Len >= 2 && offset + 2 + app0Len <= compressedBytes.length) {
      return offset + 2 + app0Len;
    }
  }
  return offset;
}

/**
 * Copies IPTC (APP13), XMP, and EXIF (with Orientation reset to 1) from `sourceFile`
 * into `compressedJpeg`. Never throws — returns `compressedJpeg` on unsupported inputs.
 */
export async function preserveJpegMetadata(
  sourceFile: Blob,
  compressedJpeg: Blob
): Promise<Blob> {
  try {
    // JPEG header segments (APP1/APP13) live at the start before SOS; 512 KB covers large XMP/IPTC blocks.
    const headerSlice = sourceFile.slice(0, 512 * 1024);
    const sourceBytes = new Uint8Array(await headerSlice.arrayBuffer());
    const segments = extractMetadataSegments(sourceBytes);
    if (segments.length === 0) {
      return compressedJpeg;
    }

    const compressedBytes = new Uint8Array(await compressedJpeg.arrayBuffer());
    if (!isJpeg(compressedBytes)) {
      return compressedJpeg;
    }

    const insertAt = findInsertionOffset(compressedBytes);
    const parts: BlobPart[] = [
      compressedBytes.slice(0, insertAt),
      ...segments.map((seg) => seg.slice()),
      compressedBytes.slice(insertAt),
    ];

    return new Blob(parts, { type: "image/jpeg" });
  } catch {
    return compressedJpeg;
  }
}
