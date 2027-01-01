// Post-build step: shrinks the prerendered home page to plain HTML plus CSS.
// The page only has links, so it needs no hydration. Remove the Next.js
// runtime scripts, preloads, RSC payload, and leftover markers.
// If the page gains interactivity, remove this step from the build script.
import { readFileSync, writeFileSync } from "node:fs";

const file = ".next/server/app/index.html";
const before = readFileSync(file, "utf8");
const after = before
  .replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "")
  .replace(/<link\b[^>]*\brel="(?:preload|icon)"[^>]*>/g, "")
  .replace(/<div hidden="">[\s\S]*?<\/div>/g, "")
  .replace(/<!--[\s\S]*?-->/g, "")
  .replace(/<meta charSet="utf-8"\/>/, '<meta charset="utf-8"/>')
  .replace(/ data-precedence="next"/, "")
  .replace(/^<!DOCTYPE html>/, "<!doctype html>");

if (/<script\b|__next_f/.test(after)) {
  throw new Error("strip-runtime: script tags remain in " + file);
}
writeFileSync(file, after);
console.log(`strip-runtime: ${before.length} -> ${after.length} bytes`);
