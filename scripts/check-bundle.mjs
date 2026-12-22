// Fails when the JavaScript the front page needs before it is usable outgrows its budget, or
// when Three.js slips into it. Run after `npm run build`.
import { readFileSync } from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";

const BUDGET_KB = 190;

const html = readFileSync(".next/server/app/index.html", "utf8");
// Browsers from the last years skip the `noModule` polyfills, so those do not count.
const tags = (html.match(/<script[^>]*src="[^"]+"[^>]*>/g) ?? []).filter((tag) => !/nomodule/i.test(tag));
const scripts = [...new Set(tags.flatMap((tag) => tag.match(/\/_next\/static\/chunks\/[\w.~-]+\.js/g) ?? []))];
const files = scripts.map((url) => ({ url, code: readFileSync(path.join(".next", url.replace("/_next/", ""))) }));
const totalKb = files.reduce((total, { code }) => total + gzipSync(code).length, 0) / 1024;
const withThree = files.filter(({ code }) => code.includes("WebGLRenderer"));

console.log(`First load: ${totalKb.toFixed(1)} kB of JavaScript (gzip) in ${files.length} files. Budget: ${BUDGET_KB} kB.`);
if (files.length === 0) fail("No scripts found in the front page. Has the build output moved?");
if (withThree.length > 0) fail(`Three.js is in the first load: ${withThree.map(({ url }) => url).join(", ")}`);
if (totalKb > BUDGET_KB) fail("Over budget.");

function fail(message) {
  console.error(message);
  process.exit(1);
}
