import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { buildHtml } from "./index.ts";

Deno.test("administrator reminders cannot render submitted HTML or link attribute injection", () => {
  const html = buildHtml('<img src=x onerror="evil()">', 'https://example.invalid/?token=test" onclick="evil()');
  assert(!html.includes('<img src=x'));
  assert(!html.includes('href="https://example.invalid/?token=test" onclick='));
  assert(html.includes('&lt;img'));
  assert(html.includes('&quot; onclick=&quot;'));
});

Deno.test("administrator reminder names retain international letters while removing controls and bounding length", () => {
  const name = "Élodie 李明 José\u202e" + "李".repeat(300);
  const html = buildHtml(name, "https://example.invalid/?token=test");
  assert(!html.includes("\u202e"));
  const greeting = html.match(/>Hi (.*), did our email land in spam\?/);
  assert(greeting);
  assertEquals(Array.from(greeting[1]).length,255);
  assert(greeting[1].startsWith("Élodie 李明 José"));
});