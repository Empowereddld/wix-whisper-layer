import { readFileSync } from "node:fs";
import { render, waitFor } from "@testing-library/react";
import { HelmetProvider } from "react-helmet-async";
import { expect, it } from "vitest";
import SEOHead, { BASE_URL } from "@/components/SEOHead";

it("replaces static head defaults on direct entry and during client navigation", async () => {
  const html = readFileSync("index.html", "utf8");
  const shell = new DOMParser().parseFromString(html, "text/html");
  const selectors = [
    'meta[name="description"]',
    'meta[property="og:url"]',
    'meta[property="og:description"]',
    'meta[name="twitter:description"]',
  ];
  for (const selector of selectors) {
    const fallback = shell.head.querySelector(selector);
    expect(fallback).toBeTruthy();
    document.head.append(fallback!.cloneNode(true));
  }
  const page = (path: string, description: string) => (
    <HelmetProvider>
      <SEOHead title="Example" path={path} description={description} />
    </HelmetProvider>
  );
  const { rerender } = render(page("/shop/books", "Books"));
  for (const [path, description] of [["/shop/books", "Books"], ["/translated-resources", "Translations"]]) {
    if (path !== "/shop/books") rerender(page(path, description));
    await waitFor(() => {
      for (const selector of selectors) {
        const tags = document.head.querySelectorAll(selector);
        expect(tags).toHaveLength(1);
        expect(tags[0].getAttribute("content")).toBe(selector.includes("og:url") ? BASE_URL + path : description);
      }
      expect(document.head.querySelectorAll('link[rel="canonical"]')).toHaveLength(1);
      expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe(BASE_URL + path);
    });
  }
});

it("lists each preferred public URL once and excludes old addresses and account routes", () => {
  const xml = readFileSync("public/sitemap.xml", "utf8");
  const sitemap = new DOMParser().parseFromString(xml, "application/xml");
  expect(sitemap.querySelector("parsererror")).toBeNull();
  const urls = Array.from(sitemap.getElementsByTagName("loc"), node => node.textContent);
  expect(new Set(urls).size).toBe(urls.length);
  for (const path of ["/translated-resources", "/shop/books", "/storypros", "/storypros/supporters", "/resources/blog/autism-vs-dld-understand-the-difference"]) {
    expect(urls).toContain(BASE_URL + path);
  }
  for (const path of ["/books", "/early-supporters", "/shop/educational-app", "/blog/autism-vs-dld-understand-the-difference", "/login", "/signup", "/hub", "/storypros/dashboard"]) {
    expect(urls).not.toContain(BASE_URL + path);
  }
});
