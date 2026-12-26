import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import BlogPostCTA from "@/components/BlogPostCTA";
import DLDvsSpeechDelaySection from "@/components/dld/DLDvsSpeechDelaySection";

describe("public reading links", () => {
  it.each(["Kids", "Parenting", "Awareness"])("links %s articles directly to Books", (category) => {
    render(<MemoryRouter><BlogPostCTA categories={[category, "DLD"]} /></MemoryRouter>);
    expect(screen.getByRole("link", { name: /Explore Our Books/i })).toHaveAttribute("href", "/shop/books");
    expect(screen.getByRole("link", { name: /Watch the Dan/i }).getAttribute("href")).toMatch(/^https:\/\/youtube\.com\//);
  });

  it("links the About DLD comparison directly to the published article", () => {
    render(<MemoryRouter><DLDvsSpeechDelaySection /></MemoryRouter>);
    expect(screen.getByRole("link", { name: /Autism vs DLD/i })).toHaveAttribute(
      "href", "/resources/blog/autism-vs-dld-understand-the-difference",
    );
  });

  it.each([["Academics", "/resources/free-course"], ["Skills", "/resources"], ["Other", "/storypros"]])(
    "keeps the existing %s destination", (category, href) => {
      render(<MemoryRouter><BlogPostCTA categories={[category]} /></MemoryRouter>);
      expect(screen.getAllByRole("link").map((link) => link.getAttribute("href"))).toContain(href);
    },
  );
});
