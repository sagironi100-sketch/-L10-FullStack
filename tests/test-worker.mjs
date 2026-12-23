// Local test for L10 worker: runs the Worker's fetch() directly in Node (no install, no deploy).
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const [workerPath, htmlPath] = process.argv.slice(2);
const worker = (await import(pathToFileURL(workerPath).href)).default;

let failed = 0;
const check = (label, cond) => { console.log(`${cond ? "PASS" : "FAIL"}  ${label}`); if (!cond) failed++; };

async function call(qs, method = "GET") {
  const res = await worker.fetch(new Request(`https://example.test/${qs}`, { method }));
  const text = await res.text();
  return { res, body: text ? JSON.parse(text) : null };
}

// Frontend: dish buttons and card titles parsed from site/index.html
const html = readFileSync(htmlPath, "utf8");
// Expected FICTIONAL data (card text in site/index.html: only dish 1 lists nuts – walnuts).
const frontend = {
  "1": { name: "סלט קינואה ועשבי תיבול", containsNuts: true,  nuts: "אגוזי מלך" },
  "2": { name: "שקשוקה ירוקה",           containsNuts: false, nuts: "" },
  "3": { name: "פסטה לימון ובזיליקום",   containsNuts: false, nuts: "" }
};
check("dish 1 card text mentions אגוזי מלך", html.includes("אגוזי מלך ורוטב לימון"));
const buttons = [...html.matchAll(/data-dish="([^"]+)"/g)].map(m => m[1]);
const cardTitles = [...html.matchAll(/<div class="dish-body">[\s\S]*?<h3>([^<]+)<\/h3>/g)].map(m => m[1]);

check(`frontend buttons are 1,2,3 (got ${buttons})`, buttons.join() === "1,2,3");

for (const id of ["1", "2", "3"]) {
  const { res, body } = await call(`?dish=${id}`);
  console.log(`\n--- ?dish=${id} -> ${res.status}`);
  console.log(JSON.stringify(body));
  const fe = frontend[id];
  check("status 200", res.status === 200);
  check("Content-Type is JSON", res.headers.get("content-type")?.startsWith("application/json"));
  check("CORS header", res.headers.get("access-control-allow-origin") === "*");
  check("name matches frontend data", body.name === fe.name);
  check("name matches card title", body.name === cardTitles[Number(id) - 1]);
  check("containsNuts matches & is boolean", typeof body.containsNuts === "boolean" && body.containsNuts === fe.containsNuts);
  check("nuts matches", body.nuts === fe.nuts);
  check("Hebrew answer present", /[\u0590-\u05FF]/.test(body.answer));
  check("marked fictional", body.fictional === true && body.disclaimer.includes("בדיוני"));
}

for (const [qs, status] of [["?dish=99", 404], ["?dish=abc", 404], ["?dish=__proto__", 404], ["", 400]]) {
  const { res, body } = await call(qs);
  console.log(`\n--- '${qs}' -> ${res.status}`);
  console.log(JSON.stringify(body));
  check(`status ${status}`, res.status === status);
  check("JSON error with ok:false", body.ok === false && typeof body.error === "string");
  check("CORS + JSON headers", res.headers.get("access-control-allow-origin") === "*" && res.headers.get("content-type")?.startsWith("application/json"));
}

const pre = await call("?dish=1", "OPTIONS");
console.log(`\n--- OPTIONS -> ${pre.res.status}`);
check("preflight 204 with CORS", pre.res.status === 204 && pre.res.headers.get("access-control-allow-methods")?.includes("GET"));
const post = await call("?dish=1", "POST");
check(`POST rejected (${post.res.status})`, post.res.status === 405);

console.log(`\n${failed === 0 ? "ALL TESTS PASSED" : failed + " TEST(S) FAILED"}`);
process.exit(failed ? 1 : 0);
