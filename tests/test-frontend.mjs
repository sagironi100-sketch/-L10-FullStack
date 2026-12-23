// Runs the page's own getDish()/DishError code (extracted from site/index.html) in Node
// against the live Worker and against failure cases.
import { readFileSync } from "node:fs";
import http from "node:http";

const html = readFileSync(process.argv[2], "utf8");
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const liveUrl = script.match(/const WORKER_URL = "([^"]+)"/)[1];
const core = script.slice(script.indexOf("class DishError"), script.indexOf("function el("));

const make = (url, timeout) =>
  Function(`const WORKER_URL = ${JSON.stringify(url)}; const TIMEOUT_MS = ${timeout};\n${core}\nreturn { getDish, DishError };`)();

let failed = 0;
const check = (label, cond, extra = "") => { console.log(`${cond ? "PASS" : "FAIL"}  ${label}${extra ? "  -> " + extra : ""}`); if (!cond) failed++; };
const expectError = async (api, id) => { try { await api.getDish(id); return null; } catch (e) { return e; } };

console.log("Worker URL in page:", liveUrl);
const live = make(liveUrl, 10000);
const expected = { "1": [true, "אגוזי מלך"], "2": [false, ""], "3": [false, ""] };
for (const id of ["1", "2", "3"]) {
  const d = await live.getDish(id);
  check(`dish ${id} live`, d.ok === true && d.containsNuts === expected[id][0] && d.nuts === expected[id][1] && d.fictional === true, `${d.name} | ${d.answer}`);
}

let e = await expectError(live, "99");
check("unknown dish -> DishError with server message", e instanceof live.DishError && e.message.includes("404"), e?.message);

// Network failure: nothing listening on this port
e = await expectError(make("http://127.0.0.1:9/", 5000), "1");
check("network down -> friendly Hebrew error", e?.message.includes("אין חיבור"), e?.message);

// Timeout + non-JSON: tiny local server
const srv = http.createServer((req, res) => {
  if (req.url.includes("slow")) return; // never answers
  res.writeHead(500, { "Content-Type": "text/html" }); res.end("<h1>oops</h1>");
}).listen(0, "127.0.0.1");
await new Promise(r => srv.once("listening", r));
const port = srv.address().port;
e = await expectError(make(`http://127.0.0.1:${port}/slow`, 500), "1");
check("timeout -> Hebrew timeout error", e?.message.includes("לא הגיב בזמן"), e?.message);
e = await expectError(make(`http://127.0.0.1:${port}/bad`, 5000), "1");
check("non-JSON response -> Hebrew error", e?.message.includes("לא תקינה"), e?.message);
srv.closeAllConnections(); srv.close();

console.log(`\n${failed === 0 ? "ALL TESTS PASSED" : failed + " TEST(S) FAILED"}`);
process.exit(failed ? 1 : 0);
