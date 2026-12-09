// Renders assets/logo.png (MAX TV gold badge) for @capacitor/assets. Uses sharp (installed with @capacitor/assets).
import sharp from "sharp";
import { mkdirSync } from "node:fs";

const S = 2732, B = 1400, X = (S - B) / 2;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 ${S} ${S}">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#f6d67c"/><stop offset="0.55" stop-color="#e9b949"/><stop offset="1" stop-color="#9a731c"/>
    </linearGradient>
    <linearGradient id="s" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff" stop-opacity="0.5"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect x="${X}" y="${X}" width="${B}" height="${B}" rx="350" fill="url(#g)"/>
  <rect x="${X}" y="${X}" width="${B}" height="${B / 2}" rx="350" fill="url(#s)"/>
  <path d="M ${S / 2 - 190} ${S / 2 - 300} L ${S / 2 + 330} ${S / 2} L ${S / 2 - 190} ${S / 2 + 300} Z" fill="#171307"/>
</svg>`;
mkdirSync("assets", { recursive: true });
await sharp(Buffer.from(svg)).png().toFile("assets/logo.png");
console.log("assets/logo.png created");
