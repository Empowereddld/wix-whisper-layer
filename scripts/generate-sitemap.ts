// Runs before `vite dev` and `vite build` (predev/prebuild hooks); writes public/sitemap.xml.
// Pulls published blog posts from Supabase so new posts auto-appear in the sitemap.

import { writeFileSync } from "fs";
import { resolve } from "path";

const BASE_URL = "https://www.empowereddld.com";

// These are public (publishable) values, safe to inline. The build environment
// does not always expose the VITE_* vars to prebuild scripts, so fall back to
// the same defaults vite.config.ts uses instead of failing the build.
const SUPABASE_URL = process.env.VITE_SUPABASE_URL || "https://haafpznzuazanylcelse.supabase.co";
const SUPABASE_ANON_KEY =
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhhYWZwem56dWF6YW55bGNlbHNlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzIyNDk2MTYsImV4cCI6MjA4NzgyNTYxNn0.Fx2Fxcu1zGUXUVQ6lngLrhlA_uVyvLr1PmPjjsS4Cw0";

interface SitemapEntry {
  path: string;
  lastmod?: string;
  changefreq?: "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never";
  priority?: string;
}

const staticEntries: SitemapEntry[] = [
  { path: "/", changefreq: "weekly", priority: "1.0" },
  { path: "/who-we-serve", changefreq: "monthly", priority: "0.9" },
  { path: "/for-parents", changefreq: "monthly", priority: "0.9" },
  { path: "/for-therapists", changefreq: "monthly", priority: "0.9" },
  { path: "/for-educators", changefreq: "monthly", priority: "0.9" },
  { path: "/for-organizations", changefreq: "monthly", priority: "0.9" },
  { path: "/why-empowered-dld", changefreq: "monthly", priority: "0.9" },
  { path: "/about-dld", changefreq: "monthly", priority: "0.9" },
  { path: "/resources", changefreq: "weekly", priority: "0.8" },
  { path: "/resources/blog", changefreq: "weekly", priority: "0.8" },
  { path: "/resources/podcasts", changefreq: "monthly", priority: "0.7" },
  { path: "/resources/free-course", changefreq: "monthly", priority: "0.8" },
  { path: "/resources/downloadables", changefreq: "monthly", priority: "0.8" },
  { path: "/resources/language-impact-checklist", changefreq: "monthly", priority: "0.7" },
  { path: "/resources/how-to-explain-dld-to-your-child", changefreq: "monthly", priority: "0.8" },
  { path: "/music", changefreq: "monthly", priority: "0.8" },
  { path: "/shop", changefreq: "weekly", priority: "0.8" },
  { path: "/shop/all", changefreq: "weekly", priority: "0.8" },
  { path: "/shop/books", changefreq: "monthly", priority: "0.8" },
  { path: "/shop/parent-guidebook", changefreq: "monthly", priority: "0.8" },
  { path: "/shop/merch", changefreq: "weekly", priority: "0.8" },
  { path: "/shop/bulk-orders", changefreq: "monthly", priority: "0.7" },
  { path: "/shop/educational-app", changefreq: "monthly", priority: "0.7" },
  { path: "/work-with-us", changefreq: "monthly", priority: "0.7" },
  { path: "/contact", changefreq: "monthly", priority: "0.6" },
  { path: "/storypros", changefreq: "weekly", priority: "0.7" },
  { path: "/storypros/supporters", changefreq: "weekly", priority: "0.5" },
  // /privacy-policy, /terms-and-conditions and /disclaimer are intentionally
  // noindex, so they must NOT be submitted here — submitting a noindex page
  // sends Google conflicting signals and shows up as a coverage error.
];

async function fetchBlogEntries(): Promise<SitemapEntry[]> {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    throw new Error(
      "Supabase env vars missing (VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY). " +
        "Refusing to write a sitemap with no blog posts."
    );
  }

  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/blog_posts?select=slug,updated_at,published_at&status=eq.published`,
    {
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      },
    }
  );

  if (!res.ok) {
    throw new Error(`Blog fetch failed with HTTP ${res.status}: ${await res.text()}`);
  }

  const rows = (await res.json()) as Array<{
    slug: string;
    updated_at: string | null;
    published_at: string | null;
  }>;

  // A zero-post result is always a bug, never a valid state: the site has
  // published posts. Failing here surfaces the problem at build time instead of
  // silently shipping a sitemap that omits every blog post.
  if (rows.length === 0) {
    throw new Error("Blog fetch returned 0 published posts. Refusing to write an incomplete sitemap.");
  }

  return rows.map((row) => ({
    path: `/resources/blog/${row.slug}`,
    lastmod: (row.updated_at || row.published_at || "").split("T")[0] || undefined,
    changefreq: "monthly" as const,
    priority: "0.7",
  }));
}


// Real published merch product URLs (never the dynamic /shop/merch/:handle placeholder).
const SHOPIFY_STOREFRONT_URL =
  "https://wix-whisper-layer-8yzs2.myshopify.com/api/2025-07/graphql.json";
const SHOPIFY_STOREFRONT_TOKEN = "9a650bbe2ebffac0c2d96cacb8963043";

async function fetchMerchEntries(): Promise<SitemapEntry[]> {
  try {
    const res = await fetch(SHOPIFY_STOREFRONT_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Shopify-Storefront-Access-Token": SHOPIFY_STOREFRONT_TOKEN,
      },
      body: JSON.stringify({
        query: `{ products(first: 100) { edges { node { handle updatedAt } } } }`,
      }),
    });
    if (!res.ok) {
      console.warn(`[sitemap] Shopify fetch failed: ${res.status}`);
      return [];
    }
    const json = (await res.json()) as {
      data?: { products?: { edges?: Array<{ node: { handle: string; updatedAt: string } }> } };
    };
    const edges = json.data?.products?.edges ?? [];
    return edges.map((e) => ({
      path: `/shop/merch/${e.node.handle}`,
      lastmod: (e.node.updatedAt || "").split("T")[0] || undefined,
      changefreq: "weekly" as const,
      priority: "0.6",
    }));
  } catch (err) {
    console.warn(`[sitemap] Shopify fetch error: ${(err as Error).message}`);
    return [];
  }
}

function generateSitemap(entries: SitemapEntry[]) {
  const urls = entries.map((e) =>
    [
      `  <url>`,
      `    <loc>${BASE_URL}${e.path}</loc>`,
      e.lastmod ? `    <lastmod>${e.lastmod}</lastmod>` : null,
      e.changefreq ? `    <changefreq>${e.changefreq}</changefreq>` : null,
      e.priority ? `    <priority>${e.priority}</priority>` : null,
      `  </url>`,
    ]
      .filter(Boolean)
      .join("\n")
  );

  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`,
    ...urls,
    `</urlset>`,
  ].join("\n");
}

(async () => {
  const [blogEntries, merchEntries] = await Promise.all([fetchBlogEntries(), fetchMerchEntries()]);
  const entries = [...staticEntries, ...blogEntries, ...merchEntries];
  writeFileSync(resolve("public/sitemap.xml"), generateSitemap(entries));
  console.log(
    `[sitemap] Wrote ${entries.length} entries (${blogEntries.length} blog posts, ${merchEntries.length} merch products).`
  );
})().catch((err) => {
  // Fail the build loudly rather than publishing a silently incomplete sitemap.
  console.error(`[sitemap] FAILED: ${(err as Error).message}`);
  process.exit(1);
});

