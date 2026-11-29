import { describe, expect, it } from "vitest";
import { resourcePreviewUrl } from "./resourcePreview";

const publicRoot = "https://haafpznzuazanylcelse.supabase.co/storage/v1/object/public/";

describe("resource preview URL isolation", () => {
  it("maps an existing oversized sample to a display-only WebP", () => {
    const source = `${publicRoot}thumbnails/iep-preview-page-1.png`;
    const display = resourcePreviewUrl(source);
    expect(display).not.toBe(source);
    expect(display).toContain("iep-preview-page-1.webp");
  });

  it("leaves the approved French poster preview unchanged", () => {
    const source = `${publicRoot}thumbnails/translations/word-finding-strategies-french.webp`;
    expect(resourcePreviewUrl(source)).toBe(source);
  });

  it("never substitutes the French poster's original PNG", () => {
    const original = `${publicRoot}resources/translations/word-finding-strategies-french.png`;
    expect(resourcePreviewUrl(original)).toBe(original);
  });

  it("preserves future editor uploads without code changes", () => {
    const upload = `${publicRoot}thumbnails/future-spanish-resource.png`;
    expect(resourcePreviewUrl(upload)).toBe(upload);
  });

  it("matches the complete URL rather than a filename from another origin", () => {
    const other = "https://example.org/iep-preview-page-1.png";
    expect(resourcePreviewUrl(other)).toBe(other);
  });
});