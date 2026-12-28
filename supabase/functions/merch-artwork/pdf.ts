import { PDFDocument, PDFName, PDFNumber } from "npm:pdf-lib@1.17.1";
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
