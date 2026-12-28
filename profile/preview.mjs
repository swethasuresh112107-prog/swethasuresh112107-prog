import fs from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CARDS_DIR = path.join(__dirname, "cards");
const CONFIG_PATH = path.join(__dirname, "config.json");
const PORT = Number(process.env.PORT || 4321);

function cardBlock(name, alt, width, mode) {
  return `<img alt="${alt}" src="/cards/${name}-${mode}.svg" width="${width}" />`;
}

function renderSection(config, mode) {
  const projectRows = [];
  for (let i = 0; i < config.projects.length; i += 2) {
    const pair = config.projects
      .slice(i, i + 2)
      .map(
        (proj, j) =>
          `<a href="${proj.url}" target="_blank" rel="noreferrer">${cardBlock(
            `project-${i + j + 1}`,
            proj.name,
            "49%",
            mode
          )}</a>`
      )
      .join("\n");
    projectRows.push(`<div class="row">${pair}</div>`);
  }

  const links = config.links
    .map(
      (l, i) =>
        `<a href="${l.url}" target="_blank" rel="noreferrer">${cardBlock(
          `link-${i + 1}`,
          l.label,
          "23%",
          mode
        )}</a>`
    )
    .join("\n");

  return `<section class="readme ${mode}">
    <div class="badge">${mode.toUpperCase()} MODE · GitHub README width (890px)</div>
    <div class="stack">
      ${cardBlock("header", config.name, "100%", mode)}
      ${cardBlock("about", "About", "100%", mode)}
      ${cardBlock("stack", "Stack", "100%", mode)}
      <div class="row">
        ${cardBlock("stats", "Stats", "49%", mode)}
        ${cardBlock("languages", "Languages", "49%", mode)}
      </div>
      ${cardBlock("streak", "Streak", "100%", mode)}
      ${cardBlock("projects-heading", "Projects", "100%", mode)}
      ${projectRows.join("\n")}
      <div class="row links">${links}</div>
      ${cardBlock("footer", "Footer", "100%", mode)}
    </div>
  </section>`;
}

function buildHtml(config) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${config.name} — Profile Cards Preview</title>
<style>
  * { box-sizing: border-box; }
  body {
    margin: 0;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    background: #1a1617;
    color: #f6efe9;
  }
  header.bar {
    position: sticky;
    top: 0;
    z-index: 10;
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    align-items: center;
    justify-content: space-between;
    padding: 12px 20px;
    background: rgba(20, 10, 11, 0.92);
    backdrop-filter: blur(8px);
    border-bottom: 1px solid #2e1a1c;
  }
  .title { font-size: 13px; letter-spacing: 0.04em; color: #f6efe9; }
  .btns { display: flex; gap: 8px; }
  button {
    font: inherit;
    font-size: 12px;
    padding: 6px 12px;
    border-radius: 6px;
    border: 1px solid #3f2427;
    background: #24100f;
    color: #f6efe9;
    cursor: pointer;
  }
  button.active {
    background: #e1141a;
    border-color: #e1141a;
    color: #fff;
  }
  main {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 32px;
    padding: 28px 16px 64px;
  }
  .readme {
    width: 100%;
    max-width: 922px;
    padding: 16px;
    border-radius: 12px;
    border: 1px solid transparent;
  }
  .readme.light {
    background: #ffffff;
    border-color: #d0d7de;
    color: #1f2328;
  }
  .readme.dark {
    background: #0d1117;
    border-color: #30363d;
    color: #e6edf3;
  }
  .badge {
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.08em;
    opacity: 0.65;
    margin-bottom: 12px;
  }
  .stack {
    max-width: 890px;
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 2%;
  }
  .row.links { justify-content: space-between; }
  .row a { display: contents; }
  img { display: block; height: auto; }
  .hidden { display: none; }
</style>
</head>
<body>
  <header class="bar">
    <div class="title">@${config.username} · Animated SVG Profile Cards Preview</div>
    <div class="btns">
      <button id="btn-both" class="active">Both</button>
      <button id="btn-light">Light</button>
      <button id="btn-dark">Dark</button>
      <button id="btn-reload">Replay</button>
    </div>
  </header>
  <main>
    ${renderSection(config, "light")}
    ${renderSection(config, "dark")}
  </main>
  <script>
    const light = document.querySelector(".readme.light");
    const dark = document.querySelector(".readme.dark");
    const btns = ["both", "light", "dark"];
    function setMode(m) {
      btns.forEach((b) => document.getElementById("btn-" + b).classList.toggle("active", b === m));
      light.classList.toggle("hidden", m === "dark");
      dark.classList.toggle("hidden", m === "light");
    }
    document.getElementById("btn-both").onclick = () => setMode("both");
    document.getElementById("btn-light").onclick = () => setMode("light");
    document.getElementById("btn-dark").onclick = () => setMode("dark");
    document.getElementById("btn-reload").onclick = () => location.reload();
  </script>
</body>
</html>`;
}

const server = http.createServer(async (req, res) => {
  try {
    const urlPath = (req.url || "/").split("?")[0];
    if (urlPath === "/") {
      const config = JSON.parse(await fs.readFile(CONFIG_PATH, "utf8"));
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(buildHtml(config));
      return;
    }
    if (urlPath.startsWith("/cards/") && urlPath.endsWith(".svg")) {
      const file = path.basename(urlPath);
      const data = await fs.readFile(path.join(CARDS_DIR, file));
      res.writeHead(200, {
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Cache-Control": "no-store",
      });
      res.end(data);
      return;
    }
    res.writeHead(404);
    res.end("Not found");
  } catch (err) {
    res.writeHead(500);
    res.end(String(err));
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Preview running at http://127.0.0.1:${PORT}`);
});
