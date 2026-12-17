import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";

const root = new URL("./dist/", import.meta.url).pathname;
const port = Number(process.env.PORT || 4173);
const mime = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".woff2": "font/woff2", ".json": "application/json" };
const fallback = "أفهم سؤالك. جرّب سؤالي عن خطة المذاكرة أو اختيار مادة أو تجهيز اختبار.";

async function askModel(message) {
  const key = process.env.OPENAI_API_KEY;
  const base = process.env.OPENAI_API_BASE || "https://api.openai.com/v1";
  if (!key) return fallback;
  const response = await fetch(`${base.replace(/\/$/, "")}/chat/completions`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` }, body: JSON.stringify({ model: process.env.MED26_AI_MODEL || "gpt-5-mini", temperature: .35, max_tokens: 360, messages: [{ role: "system", content: "أنت مساعد MED26 الطبي. أجب بالعربية باختصار وبأسلوب دراسي آمن. لا تعط تشخيصات أو علاجاً شخصياً. ساعد في تنظيم المذاكرة وشرح المفاهيم العامة." }, { role: "user", content: message }] }) });
  if (!response.ok) throw new Error(`AI ${response.status}`);
  const data = await response.json();
  return data.choices?.[0]?.message?.content?.trim() || fallback;
}

const server = createServer(async (request, response) => {
  try {
    if (request.method === "POST" && request.url === "/api/assistant") {
      let body = ""; for await (const chunk of request) body += chunk;
      const { message } = JSON.parse(body || "{}");
      const answer = await askModel(String(message || ""));
      response.writeHead(200, { "Content-Type": "application/json; charset=utf-8" }); response.end(JSON.stringify({ answer })); return;
    }
    const pathname = decodeURIComponent((request.url || "/").split("?")[0]);
    const safe = normalize(pathname).replace(/^\.\.(\/|\\)/, "");
    let file = join(root, safe === "/" ? "index.html" : safe);
    try { await readFile(file); } catch { file = join(root, "index.html"); }
    const content = await readFile(file); response.writeHead(200, { "Content-Type": mime[extname(file)] || "application/octet-stream", "Cache-Control": "no-store" }); response.end(content);
  } catch { response.writeHead(500); response.end("preview error"); }
});
server.listen(port, "0.0.0.0", () => console.log(`MED26 preview listening on ${port}`));
