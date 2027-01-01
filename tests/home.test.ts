import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { readFileSync } from "node:fs";
import { after, before, test } from "node:test";

// Runs against the real production build, so run the build first.
const port = Number(process.env.TEST_PORT ?? 3100);
const base = `http://127.0.0.1:${port}`;
let server: ChildProcess;
let html = "";

before(async () => {
  server = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", String(port)],
    { stdio: "inherit" },
  );
  for (let attempt = 0; attempt < 60; attempt++) {
    try {
      const response = await fetch(base);
      if (response.ok) {
        html = await response.text();
        return;
      }
    } catch {
      // The server is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error("The app did not start within 30 seconds.");
});

after(() => {
  server?.kill();
});

test("the home page shows both buttons", () => {
  assert.match(html, /Deploy Now/);
  assert.match(html, /Documentation/);
});

test("links that open a new tab do not expose this page to the other site", () => {
  const newTabLinks = [...html.matchAll(/<a\b[^>]*target="_blank"[^>]*>/g)].map(([tag]) => tag);
  assert.ok(newTabLinks.length > 0, "expected at least one link that opens a new tab");
  for (const tag of newTabLinks) {
    assert.match(tag, /rel="[^"]*\bnoopener\b[^"]*"/, tag);
  }
});

test("the home page downloads less than the page weight limit", async () => {
  const limit = Number(readFileSync("tests/page-weight-limit.txt", "utf8").trim());
  assert.ok(limit > 0, "the limit must be a positive number of bytes");
  const files = new Set(
    [...html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+)"/g)].map(([, path]) => path),
  );
  assert.ok(files.size > 0, "expected the page to load at least one file");
  let total = Buffer.byteLength(html);
  for (const path of files) {
    const response = await fetch(base + path.replaceAll("&amp;", "&"));
    assert.equal(response.status, 200, path);
    total += (await response.arrayBuffer()).byteLength;
  }
  assert.ok(total <= limit, `the page downloads ${total} bytes and the limit is ${limit}`);
});
