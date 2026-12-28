import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Plugin } from "vite";

// Social crawlers may read the first HTML response without executing React.
export function guideShare(): Plugin {
  return {
    name: "waiting-list-share",
    apply: "build",
    enforce: "post",
    writeBundle({ dir }) {
      if (!dir) return;
      const route = "shop/while-youre-on-a-waiting-list";
      const site = "https://www.empowereddld.com";
      const title = "While You’re on a Waiting List | Empowered DLD";
      const description = "Ten audio episodes, a printable guide and a workbook for parents of children aged 6 to 12 waiting for a speech and language assessment.";
      const image = site + "/while-youre-on-a-waiting-list.png";
      const tags: Record<string, string> = {
        description, "og:title": title, "og:description": description,
        "og:image": image, "og:image:alt": "While You’re on a Waiting List, a parent audio guide",
        "og:url": site + "/" + route, "twitter:title": title,
        "twitter:description": description, "twitter:image": image,
      };
      const html = readFileSync(join(dir, "index.html"), "utf8")
        .replace(/<title>.*?<\/title>/, "<title>" + title + "</title>")
        .replace(/(<meta (?:property|name)="([^"]+)" content=")[^"]*/g,
          (tag, prefix, name) => Object.hasOwn(tags, name) ? prefix + tags[name] : tag);
      mkdirSync(join(dir, route), { recursive: true });
      writeFileSync(join(dir, route, "index.html"), html);
    },
  };
}
