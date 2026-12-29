import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ScrollToTop from "./ScrollToTop";

const Links = () => {
  const navigate = useNavigate();
  return (
    <>
      <button onClick={() => navigate("?language=Welsh", { replace: true, preventScrollReset: true })}>
        pick a language
      </button>
      <button onClick={() => navigate("/shop/books")}>go to another page</button>
    </>
  );
};

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <ScrollToTop />
      <Routes>
        <Route path="/shop/all" element={<Links />} />
        <Route path="/shop/books" element={<p>Books</p>} />
      </Routes>
    </MemoryRouter>,
  );

describe("scroll position when the address changes", () => {
  let scrollTo: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  });

  afterEach(() => {
    scrollTo.mockRestore();
  });

  it("keeps you put when only the query changes on the page you are on", () => {
    renderAt("/shop/all?book=dan-and-the-paper-airplane");
    scrollTo.mockClear();
    fireEvent.click(screen.getByRole("button", { name: "pick a language" }));
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it("returns to the top when you move to a different page", () => {
    renderAt("/shop/all");
    scrollTo.mockClear();
    fireEvent.click(screen.getByRole("button", { name: "go to another page" }));
    expect(scrollTo).toHaveBeenCalledWith(0, 0);
  });
});
