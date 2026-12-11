/**
 * File signatures ("magic bytes") and image metadata stripping. Pure functions on
 * bytes, so the server can check what was really uploaded instead of trusting the
 * browser's declared MIME type, and remove EXIF/XMP (GPS position, camera serials,
 * names) from images before anyone else can download them.
 */

export type SniffedType = "image/png" | "image/jpeg" | "image/webp" | "application/pdf" | "video/mp4" | "video/webm";

const ascii = (bytes: Uint8Array, start: number, length: number) =>
  String.fromCharCode(...bytes.subarray(start, start + length));

/** The real type of a file from its first bytes, or null if it is none of the types DLE accepts. */
export function sniffType(bytes: Uint8Array): SniffedType | null {
  if (bytes.length >= 8 && bytes[0] === 0x89 && ascii(bytes, 1, 3) === "PNG" && bytes[4] === 0x0d && bytes[5] === 0x0a) {
    return "image/png";
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length >= 12 && ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 4) === "WEBP") return "image/webp";
  if (bytes.length >= 5 && ascii(bytes, 0, 5) === "%PDF-") return "application/pdf";
  if (bytes.length >= 12 && ascii(bytes, 4, 4) === "ftyp") return "video/mp4";
  if (bytes.length >= 4 && bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) return "video/webm";
  return null;
}

function concat(parts: Uint8Array[]) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

/** JPEG: drop APP1 (EXIF, XMP) and APP13 (IPTC/Photoshop) segments; image data is untouched. */
function stripJpeg(bytes: Uint8Array): Uint8Array {
  const parts: Uint8Array[] = [bytes.subarray(0, 2)];
  let i = 2;
  while (i + 4 <= bytes.length) {
    if (bytes[i] !== 0xff) return bytes; // not a well-formed marker: leave the file as it is
    const marker = bytes[i + 1]!;
    if (marker === 0xda) {
      // Start of scan: everything from here is image data.
      parts.push(bytes.subarray(i));
      return concat(parts);
    }
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      parts.push(bytes.subarray(i, i + 2));
      i += 2;
      continue;
    }
    const length = (bytes[i + 2]! << 8) | bytes[i + 3]!;
    if (length < 2 || i + 2 + length > bytes.length) return bytes;
    if (marker !== 0xe1 && marker !== 0xed) parts.push(bytes.subarray(i, i + 2 + length));
    i += 2 + length;
  }
  return bytes;
}

/** PNG: drop eXIf and text chunks (tEXt, zTXt, iTXt) and the timestamp (tIME). */
function stripPng(bytes: Uint8Array): Uint8Array {
  const drop = new Set(["eXIf", "tEXt", "zTXt", "iTXt", "tIME"]);
  const parts: Uint8Array[] = [bytes.subarray(0, 8)];
  let i = 8;
  while (i + 12 <= bytes.length) {
    const length = ((bytes[i]! << 24) >>> 0) + (bytes[i + 1]! << 16) + (bytes[i + 2]! << 8) + bytes[i + 3]!;
    const type = ascii(bytes, i + 4, 4);
    const end = i + 12 + length;
    if (end > bytes.length) return bytes;
    if (!drop.has(type)) parts.push(bytes.subarray(i, end));
    i = end;
    if (type === "IEND") return concat(parts);
  }
  return bytes;
}

/** WebP: drop EXIF and XMP chunks and clear their flags in the VP8X header. */
function stripWebp(bytes: Uint8Array): Uint8Array {
  const chunks: Uint8Array[] = [];
  let i = 12;
  let changed = false;
  while (i + 8 <= bytes.length) {
    const type = ascii(bytes, i, 4);
    const size = bytes[i + 4]! | (bytes[i + 5]! << 8) | (bytes[i + 6]! << 16) | (bytes[i + 7]! << 24);
    const end = i + 8 + size + (size % 2);
    if (size < 0 || end > bytes.length) return bytes;
    if (type === "EXIF" || type === "XMP ") {
      changed = true;
    } else {
      const chunk = bytes.slice(i, end);
      // VP8X flags: bit 3 = EXIF present, bit 2 = XMP present.
      if (type === "VP8X" && chunk.length > 8) chunk[8] = chunk[8]! & ~0x0c;
      chunks.push(chunk);
    }
    i = end;
  }
  if (!changed) return bytes;
  const body = concat(chunks);
  const header = new Uint8Array(12);
  header.set(bytes.subarray(0, 12));
  const riffSize = body.length + 4;
  header[4] = riffSize & 0xff;
  header[5] = (riffSize >> 8) & 0xff;
  header[6] = (riffSize >> 16) & 0xff;
  header[7] = (riffSize >> 24) & 0xff;
  return concat([header, body]);
}

/** Returns the image without embedded metadata (the same bytes if there was none, or for other types). */
export function stripImageMetadata(bytes: Uint8Array, type: SniffedType): Uint8Array {
  if (type === "image/jpeg") return stripJpeg(bytes);
  if (type === "image/png") return stripPng(bytes);
  if (type === "image/webp") return stripWebp(bytes);
  return bytes;
}
