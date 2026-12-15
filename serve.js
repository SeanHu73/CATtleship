// Tiny static server for the prototype. Usage: node serve.js  ->  http://localhost:8123
const http = require("http"), fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "web");   // the game lives in web/; this is also the folder Vercel serves
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json" };
http.createServer((req, res) => {
  const rel = decodeURIComponent(req.url.split("?")[0]).replace(/^\/+/, "") || "index.html";
  const file = path.join(ROOT, rel);
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end("Not found"); }
    res.writeHead(200, { "Content-Type": types[path.extname(file)] || "application/octet-stream" });
    res.end(data);
  });
}).listen(8123, () => console.log("CATtleship prototype at http://localhost:8123"));
