/**
 * Photos are re-encoded in the browser, which drops EXIF. The server still
 * strips metadata itself (ADR 0016), because a request can skip the browser.
 */
export const photoMaxBytes = 600 * 1024;

export function isJpeg(bytes: Uint8Array): boolean {
  return bytes.length > 4 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

const SOS = 0xda;
const EOI = 0xd9;
const isRestart = (marker: number) => marker >= 0xd0 && marker <= 0xd7;

// APP1 (EXIF, XMP) to APP15 can carry GPS, camera serials and thumbnails;
// COM holds free text. APP0 (JFIF) and APP14 (Adobe colour transform, which
// some decoders need) are kept.
const isMetadataMarker = (marker: number) =>
  (marker >= 0xe1 && marker <= 0xef && marker !== 0xee) || marker === 0xfe;

/**
 * Returns a copy of a JPEG without metadata segments, wherever they appear
 * (including between the scans of a progressive JPEG), and without anything
 * after the end-of-image marker. Returns null if the bytes are not a
 * well-formed JPEG.
 */
export function stripJpegMetadata(bytes: Uint8Array): Uint8Array<ArrayBuffer> | null {
  if (!isJpeg(bytes)) return null;
  const kept: Uint8Array[] = [bytes.subarray(0, 2)];
  let i = 2;
  while (i + 1 < bytes.length) {
    if (bytes[i] !== 0xff) return null;
    // Any number of 0xFF fill bytes may precede a marker.
    while (i + 1 < bytes.length && bytes[i + 1] === 0xff) i++;
    if (i + 1 >= bytes.length) return null;
    const marker = bytes[i + 1];

    if (marker === EOI) {
      kept.push(bytes.subarray(i, i + 2));
      return concat(kept);
    }
    if (isRestart(marker) || marker === 0x01) {
      kept.push(bytes.subarray(i, i + 2));
      i += 2;
      continue;
    }

    if (i + 4 > bytes.length) return null;
    const length = (bytes[i + 2] << 8) | bytes[i + 3];
    const end = i + 2 + length;
    if (length < 2 || end > bytes.length) return null;
    if (!isMetadataMarker(marker)) kept.push(bytes.subarray(i, end));
    i = end;

    if (marker === SOS) {
      // Entropy-coded data runs until a marker that is not a stuffed zero
      // byte, a restart marker or fill.
      let j = i;
      while (j + 1 < bytes.length) {
        const next = bytes[j + 1];
        if (bytes[j] === 0xff && next !== 0x00 && next !== 0xff && !isRestart(next)) break;
        j++;
      }
      if (j + 1 >= bytes.length) return null;
      kept.push(bytes.subarray(i, j));
      i = j;
    }
  }
  return null;
}

function concat(parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}
