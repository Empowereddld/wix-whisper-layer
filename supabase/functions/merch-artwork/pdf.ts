import { decodePDFRawStream, PDFArray, PDFDict, PDFDocument, PDFName, PDFNumber, PDFRawStream, PDFStream } from "npm:pdf-lib@1.17.1";
import type { PdfPage } from "../_shared/merchTemplates.ts";

const toMm = (points: number) => points * 25.4 / 72;

/** Page sizes in millimetres, or null when the file is locked or damaged. */
export async function readPdf(bytes: Uint8Array): Promise<PdfPage[] | null> {
  try {
    const pdf = await PDFDocument.load(bytes, { updateMetadata: false, throwOnInvalidObject: true });
    return pdf.getPages().map(page => {
      const media = page.getMediaBox(), crop = page.getCropBox();
      const unit = page.node.lookupMaybe(PDFName.of("UserUnit"), PDFNumber)?.asNumber() ?? 1;
      return { width: toMm(media.width * unit), height: toMm(media.height * unit), rotated: page.getRotation().angle % 360 !== 0,
        cropped: Math.abs(media.width - crop.width) > 0.5 || Math.abs(media.height - crop.height) > 0.5 };
    });
  } catch { return null; }
}

type Matrix = [number, number, number, number, number, number];
const times = (m: Matrix, n: Matrix): Matrix => [
  m[0] * n[0] + m[1] * n[2], m[0] * n[1] + m[1] * n[3], m[2] * n[0] + m[3] * n[2], m[2] * n[1] + m[3] * n[3],
  m[4] * n[0] + m[5] * n[2] + n[4], m[4] * n[1] + m[5] * n[3] + n[5],
];
const text = (stream: PDFStream) => {
  if (!(stream instanceof PDFRawStream)) throw new Error("unreadable content");
  return new TextDecoder("latin1").decode(decodePDFRawStream(stream).decode());
};
// Strings and hex data are matched first so their contents are never mistaken for drawing commands.
const TOKENS = /%[^\r\n]*|\((?:\\[\s\S]|[^\\()])*\)|<<|>>|<[0-9A-Fa-f\s]*>|\/[^\s()<>[\]{}/%]*|[[\]{}]|[^\s()<>[\]{}/%]+/g;

/** Lowest resolution of any picture as it is placed on the first page; null when the page has none. Throws when that cannot be told. */
export async function lowestPpi(bytes: Uint8Array): Promise<number | null> {
  const page = (await PDFDocument.load(bytes, { updateMetadata: false, throwOnInvalidObject: true })).getPage(0);
  let lowest: number | null = null;
  const draw = (content: string, resources: PDFDict | undefined, start: Matrix, depth: number) => {
    if (depth > 8) throw new Error("content too deep");
    const saved: Matrix[] = [];
    let at = start, args: string[] = [];
    for (const [token] of content.matchAll(TOKENS)) {
      if (token === "q") saved.push(at);
      else if (token === "Q") at = saved.pop() ?? start;
      else if (token === "cm") {
        const m = args.slice(-6).map(Number);
        if (m.length !== 6 || m.some(n => !Number.isFinite(n))) throw new Error("unreadable content");
        at = times(m as Matrix, at);
      } else if (token === "BI") throw new Error("inline picture");
      else if (token === "Do") {
        const item = resources?.lookupMaybe(PDFName.of("XObject"), PDFDict)?.lookup(PDFName.of((args.at(-1) ?? "").slice(1)));
        if (!(item instanceof PDFStream)) throw new Error("missing picture");
        const kind = item.dict.lookup(PDFName.of("Subtype"), PDFName).asString();
        if (kind === "/Image") {
          const across = item.dict.lookup(PDFName.of("Width"), PDFNumber).asNumber() * 72 / Math.hypot(at[0], at[1]);
          const down = item.dict.lookup(PDFName.of("Height"), PDFNumber).asNumber() * 72 / Math.hypot(at[2], at[3]);
          lowest = Math.min(lowest ?? Infinity, across, down);
        } else {
          const own = item.dict.lookupMaybe(PDFName.of("Matrix"), PDFArray)?.asArray().map(n => (n as PDFNumber).asNumber()) as Matrix | undefined;
          draw(text(item), item.dict.lookupMaybe(PDFName.of("Resources"), PDFDict) ?? resources, own ? times(own, at) : at, depth + 1);
        }
      }
      if (/^[A-Za-z'"*]/.test(token)) args = []; else args.push(token);
    }
  };
  const contents = page.node.Contents();
  const streams = contents instanceof PDFArray ? contents.asArray().map((_, i) => contents.lookup(i, PDFStream)) : contents ? [contents] : [];
  const unit = page.node.lookupMaybe(PDFName.of("UserUnit"), PDFNumber)?.asNumber() ?? 1;
  draw(streams.map(text).join("\n"), page.node.Resources(), [unit, 0, 0, unit, 0, 0], 0);
  return lowest;
}
