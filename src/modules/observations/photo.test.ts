import { describe, expect, it } from "vitest";
import { stripJpegMetadata } from "./photo";

const segment = (marker: number, payload: number[]) => [
  0xff,
  marker,
  (payload.length + 2) >> 8,
  (payload.length + 2) & 0xff,
  ...payload,
];

const SOI = [0xff, 0xd8];
const EOI = [0xff, 0xd9];
const app0 = segment(0xe0, [0x4a, 0x46, 0x49, 0x46, 0]); // JFIF
const exif = segment(0xe1, [0x45, 0x78, 0x69, 0x66, 0, 0, 0x47, 0x50, 0x53]); // "Exif..GPS"
const adobe = segment(0xee, [0x41, 0x64, 0x6f, 0x62, 0x65]);
const comment = segment(0xfe, [0x68, 0x69]);
const dqt = segment(0xdb, [0, 1, 2, 3]);
const sos = segment(0xda, [1, 1, 0, 0, 0x3f, 0]);
// Entropy data with a stuffed 0xFF00 and a restart marker.
const scan = [0x12, 0xff, 0x00, 0x34, 0xff, 0xd0, 0x56];

const jpeg = (...parts: number[][]) => new Uint8Array(parts.flat());

describe("stripJpegMetadata", () => {
  it("removes EXIF and comments but keeps JFIF, Adobe and image data", () => {
    const input = jpeg(SOI, app0, exif, adobe, comment, dqt, sos, scan, EOI);
    expect(stripJpegMetadata(input)).toEqual(jpeg(SOI, app0, adobe, dqt, sos, scan, EOI));
  });

  it("removes metadata between the scans of a progressive JPEG", () => {
    const input = jpeg(SOI, dqt, sos, scan, exif, sos, scan, EOI);
    expect(stripJpegMetadata(input)).toEqual(jpeg(SOI, dqt, sos, scan, sos, scan, EOI));
  });

  it("drops data appended after the end of the image", () => {
    const input = jpeg(SOI, dqt, sos, scan, EOI, [0x53, 0x45, 0x46]);
    expect(stripJpegMetadata(input)).toEqual(jpeg(SOI, dqt, sos, scan, EOI));
  });

  it("tolerates fill bytes before a marker", () => {
    const input = jpeg(SOI, [0xff], dqt, sos, scan, [0xff], EOI);
    // Fill between header segments is dropped; fill ending a scan is kept.
    expect(stripJpegMetadata(input)).toEqual(jpeg(SOI, dqt, sos, scan, [0xff], EOI));
  });

  it("rejects files that are not JPEG or are cut short", () => {
    expect(stripJpegMetadata(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0]))).toBeNull();
    expect(stripJpegMetadata(jpeg(SOI, dqt, sos, scan))).toBeNull();
    expect(stripJpegMetadata(jpeg(SOI, [0xff, 0xe1, 0x00, 0x40, 1, 2]))).toBeNull();
  });
});
