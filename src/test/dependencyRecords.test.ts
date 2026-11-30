// @vitest-environment node
import { readFileSync } from "node:fs";
import { parseConfigFileTextToJson } from "typescript";
import { expect, it } from "vitest";

const manifest = JSON.parse(readFileSync("package.json", "utf8"));
const npm = JSON.parse(readFileSync("package-lock.json", "utf8"));
const bun = parseConfigFileTextToJson("bun.lock", readFileSync("bun.lock", "utf8")).config;

it("npm records the complete current manifest rather than the historical dependency list", () => {
  expect(npm.packages[""].dependencies).toEqual(manifest.dependencies);
  expect(npm.packages[""].devDependencies).toEqual(manifest.devDependencies);
});

it("both installers retain the approved same-major security versions", () => {
  for (const [name, version] of Object.entries({
    "react-router-dom": "6.30.6", "react-router": "6.30.6", lodash: "4.18.1", ws: "8.23.1",
  })) {
    expect(npm.packages[`node_modules/${name}`].version).toBe(version);
    expect(bun.packages[name][0]).toBe(`${name}@${version}`);
  }
});

it("every npm package has the same version and integrity as the tested Bun record", () => {
  const expectedPaths = [""];
  for (const [key, value] of Object.entries(bun.packages)) {
    const row = value as [string, string, Record<string, unknown>, string];
    const parts = key.match(/@[^/]+\/[^/]+|[^/]+/g);
    if (!parts) throw new Error(`Invalid package key: ${key}`);
    const path = `node_modules/${parts.join("/node_modules/")}`;
    expectedPaths.push(path);
    expect(npm.packages[path]?.version).toBe(row[0].slice(row[0].lastIndexOf("@") + 1));
    expect(npm.packages[path]?.integrity).toBe(row[3]);
    for (const field of ["dependencies", "optionalDependencies", "peerDependencies"]) {
      expect(npm.packages[path]?.[field] ?? {}).toEqual(row[2][field] ?? {});
    }
  }
  expect(Object.keys(npm.packages).sort()).toEqual(expectedPaths.sort());
});