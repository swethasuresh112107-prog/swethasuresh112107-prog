import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CARDS_DIR = path.join(__dirname, "cards");

async function main() {
  const files = (await fs.readdir(CARDS_DIR)).filter((f) => f.endsWith(".svg")).sort();
  if (files.length === 0) throw new Error("No SVG files found in profile/cards/");

  let errors = 0;
  let totalBytes = 0;

  for (const file of files) {
    const content = await fs.readFile(path.join(CARDS_DIR, file), "utf8");
    const size = Buffer.byteLength(content, "utf8");
    totalBytes += size;
    const issues = [];

    if (!content.trimStart().startsWith("<?xml")) issues.push("missing XML declaration");
    if (!content.includes('<svg xmlns="http://www.w3.org/2000/svg"')) issues.push("missing SVG xmlns");
    if (!content.trimEnd().endsWith("</svg>")) issues.push("missing closing </svg>");
    if (/<script\b/i.test(content)) issues.push("contains <script>");
    if (/:hover\b/i.test(content)) issues.push("contains :hover");
    if (/url\(\s*['"]?https?:/i.test(content) || /href=['"]https?:/i.test(content)) {
      issues.push("contains external URL reference");
    }
    if (!content.includes("data:font/woff2;base64,")) issues.push("missing embedded base64 woff2 font");
    if (!content.includes("prefers-reduced-motion:reduce")) issues.push("missing prefers-reduced-motion rule");

    // Quick balanced-tag sanity check for <g>, <rect>, <svg>, <defs>, <clipPath>, <linearGradient>
    for (const tag of ["svg", "g", "defs", "clipPath", "linearGradient", "style", "text"]) {
      const open = (content.match(new RegExp(`<${tag}(\\s|>)`, "g")) || []).length;
      const close = (content.match(new RegExp(`</${tag}>`, "g")) || []).length;
      const selfClose = (content.match(new RegExp(`<${tag}\\b[^>]*/>`, "g")) || []).length;
      if (open - selfClose !== close) {
        issues.push(`unbalanced <${tag}> (open=${open}, self=${selfClose}, close=${close})`);
      }
    }

    if (issues.length > 0) {
      errors += 1;
      console.error(`FAIL ${file}: ${issues.join("; ")}`);
    } else {
      console.log(`OK   ${file.padEnd(28)} ${(size / 1024).toFixed(1).padStart(6)} KB`);
    }
  }

  console.log(`\nChecked ${files.length} SVG cards (${(totalBytes / 1024).toFixed(1)} KB total). Errors: ${errors}`);
  if (errors > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
