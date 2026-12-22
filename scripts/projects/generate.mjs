// Draws one card per project: assets/projects/*.svg. Run: node scripts/projects/generate.mjs
//
// The screenshot hangs on two chains, and a line of fire burns it away to show the next one. Shots are
// 912 x 404 WebP files in scripts/projects/shots (<slug>-1 and <slug>-2), embedded in the card because
// an SVG used as an image cannot load other files.
import fs from "node:fs";
import path from "node:path";
import { between, blazes, chain, fireCss, flame, n, n2, reseed } from "../lib/fire.mjs";

const dir = import.meta.dirname;
const outDir = path.resolve(dir, "..", "..", "assets", "projects");

// Icons are drawn on a 24 x 24 grid with 1.8 px lines.
const PROJECTS = [
  {
    slug: "bwa",
    title: "Build With Agent",
    tech: "TypeScript, Electron, MCP",
    text: ["Dari satu kalimat ide menjadi peta fitur, PRD, dan", "task yang dikerjakan Claude Code atau Codex."],
    icon: "M12 8.5V12M12 12H5.5V15.5M12 12H18.5V15.5M9 3.5H15V8.5H9ZM3 15.5H8V20.5H3ZM16 15.5H21V20.5H16Z",
  },
  {
    slug: "cekhalal",
    title: "CekHalal",
    tech: "Node.js, Qwen, RAG",
    text: ["Pra-asesmen halal: AI memeriksa dokumen per butir,", "auditor yang memutuskan."],
    icon: "M14 3H6.5A1.5 1.5 0 0 0 5 4.5V19.5A1.5 1.5 0 0 0 6.5 21H17.5A1.5 1.5 0 0 0 19 19.5V8ZM14 3V8H19M8.7 14.2L11 16.5L15.5 12",
  },
  {
    slug: "portal-lssm",
    title: "Portal LSSM",
    tech: "Node.js, Ollama, Qwen 3",
    text: ["Pra-audit ISO/IEC 27001 dengan AI lokal yang wajib", "menunjukkan kutipan buktinya."],
    icon: "M12 2.8L19.5 5.6V11.5C19.5 16.2 16.4 19.7 12 21.3C7.6 19.7 4.5 16.2 4.5 11.5V5.6ZM8.5 9.5H15.5M8.5 13H13",
  },
  {
    slug: "sigap",
    title: "SIGAP",
    tech: "Expo, React Native, Firebase",
    text: ["Keselamatan berkendara siswa: mendeteksi kecelakaan", "lalu mengirim SOS beserta lokasinya."],
    icon: "M4 15.5V12A8 8 0 0 1 20 12V15.5A2 2 0 0 1 18 17.5H6A2 2 0 0 1 4 15.5ZM20 12.5H12.5A2.5 2.5 0 0 1 12.5 8H18.9M8 21H16",
  },
  {
    slug: "autonotes",
    title: "AutoNotes",
    tech: "Tauri, Rust, React",
    text: ["Catatan desktop offline yang membetulkan salah ketik", "saat kamu menulis."],
    icon: "M12.5 5H5.5A1.5 1.5 0 0 0 4 6.5V18.5A1.5 1.5 0 0 0 5.5 20H17.5A1.5 1.5 0 0 0 19 18.5V11.5M18 3.2L20.8 6L12.5 14.3L9 15L9.7 11.5Z",
  },
  {
    slug: "icegirl",
    title: "IceGirl",
    tech: "Node.js, Live2D, Claude API",
    text: ["Asisten suara AI dengan avatar Live2D yang bicara", "dan berekspresi."],
    icon: "M12 2.5V21.5M3.8 7.2L20.2 16.8M20.2 7.2L3.8 16.8M9.5 4.3L12 6.8L14.5 4.3M9.5 19.7L12 17.2L14.5 19.7M4 10.6L7.5 9.3L6.8 5.8M20 13.4L16.5 14.7L17.2 18.2M20 10.6L16.5 9.3L17.2 5.8M4 13.4L7.5 14.7L6.8 18.2",
  },
];

const W = 480;
const H = 348;
const F = { x: 12, y: 26, w: 456, h: 202 }; // the picture
const BOTTOM = F.y + F.h;
const SERIF = "Georgia,'Times New Roman',serif";
const SANS = "'Trebuchet MS','Segoe UI',Verdana,sans-serif";
const SHOW = 12; // seconds for both pictures
const pct = (t) => `${n2((t / SHOW) * 100)}%`;
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

/**
 * A picture that is uncovered from the bottom up. The window (outer group) rises while its content sinks
 * by the same amount, so the picture stands still and only the edge moves.
 */
const LOW = F.h + 50;
const wipe = (id, from, to) => {
  const move = (name, a, b) => `.${name} { transform: translateY(${a}px); animation-name: ${name}; } @keyframes ${name} { 0%, ${pct(from)} { transform: translateY(${a}px); } ${pct(to)}, 100% { transform: translateY(${b}px); } }`;
  return [move(`${id}-win`, LOW, -60), move(`${id}-pic`, -LOW, 60), move(`${id}-fire`, LOW, -60)].join("\n    ");
};
const uncover = (id, picture) => {
  const row = [];
  for (let x = F.x - 8; x <= F.x + F.w + 8; x += 17) row.push(flame(x + between(-4, 4), F.y + 8, between(0.5, 0.85), between(-10, 10), 3, 1.1));
  return `<g class="show ${id}-win" clip-path="url(#window)"><g class="show ${id}-pic"><use href="#${picture}"/></g></g>
    <g class="show ${id}-fire">${blazes(row, 3)}<rect x="${F.x}" y="${F.y + 4}" width="${F.w}" height="56" fill="url(#burn)"/></g>`;
};

/** A medal of black iron with a crown of thorns, on two chains. */
const medal = (x, y) => {
  let thorns = "";
  for (let i = 0; i < 12; i++) thorns += `<path d="M-3.4 -15 L${i % 2 ? 0.8 : -0.8} ${i % 2 ? -21.5 : -25.5} L3.4 -15 Z" transform="rotate(${i * 30})"/>`;
  return `<g transform="translate(${x} ${y})">
    <g class="swing">${chain(-6, 12, -13, 50, 0, 0.55, 0)}${chain(6, 12, 13, 50, 0, 0.55, 0)}</g>
    <circle r="30" fill="url(#halo)" class="heat"/>
    <g fill="#1a0807" stroke="#ff9a45" stroke-width=".9" stroke-linejoin="round">${thorns}<circle r="16"/></g>
    <circle r="11.5" fill="url(#molten)" stroke="#5a1b0e" stroke-width="1.5"/>
    <path d="M-6.5 4.5 L-7.5 -4 L-3.4 -0.5 L0 -6.5 L3.4 -0.5 L7.5 -4 L6.5 4.5 Z" fill="#1a0807"/>
  </g>`;
};

const embed = (slug, i) => `data:image/webp;base64,${fs.readFileSync(path.join(dir, "shots", `${slug}-${i}.webp`)).toString("base64")}`;

function card({ slug, title, tech, text, icon }, index) {
  reseed(100 + index);
  const edge = [];
  for (let x = F.x + 12; x <= F.x + F.w - 12; x += 13) edge.push(flame(x + between(-4, 4), BOTTOM + 1, between(0.26, 0.46), between(-8, 8), 3, 1.15));
  let embers = "";
  for (let i = 0; i < 9; i++) embers += `<circle class="ember" cx="${n(between(F.x + 20, F.x + F.w - 20))}" cy="${n(between(BOTTOM - 22, BOTTOM - 6))}" r="${n(between(0.8, 1.8))}" fill="${i % 2 ? "#ffd07a" : "#ff9a45"}" style="--d:${n(between(4, 8))}s;--w:${n(-between(0, 8))}s;--x:${n(between(-26, 26))}px"/>`;
  const label = `${title}: ${text.join(" ")} ${tech}.`;
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(label)}">
  <title>${esc(title)}</title>
  <!-- Generated by scripts/projects/generate.mjs -->
  <style>
    ${fireCss}
    .show { animation: ${SHOW}s ease-in-out ${n2(-((index * 1.9) % 4.5))}s infinite; }
    ${wipe("b", 4.6, 6)}
    ${wipe("a", 10.5, 11.9)}
    .swing { transform-origin: 0 12px; animation: swing 4.2s ease-in-out ${n2(-index * 0.7)}s infinite; }
    @keyframes swing { 0%, 100% { transform: rotate(-5deg); } 50% { transform: rotate(5deg); } }
    .ember { opacity: 0.5; animation: ember var(--d) linear var(--w) infinite; }
    @keyframes ember { 0% { opacity: 0; transform: translate(0, 0); } 15% { opacity: 0.9; } 70% { opacity: 0.45; } 100% { opacity: 0; transform: translate(var(--x), -130px); } }
    @media (prefers-reduced-motion: reduce) { * { animation: none !important; } }
  </style>
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0c0509"/><stop offset=".55" stop-color="#1d0f19"/><stop offset="1" stop-color="#3a1410"/></linearGradient>
    <radialGradient id="glow" cx=".5" cy="1.15" r=".8"><stop offset="0" stop-color="#d14a17" stop-opacity=".42"/><stop offset="1" stop-color="#7a1f10" stop-opacity="0"/></radialGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3d6"/><stop offset=".5" stop-color="#ffc766"/><stop offset="1" stop-color="#e2641f"/></linearGradient>
    <linearGradient id="burn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd07a"/><stop offset=".2" stop-color="#ee7424" stop-opacity=".85"/><stop offset="1" stop-color="#7a1f10" stop-opacity="0"/></linearGradient>
    <linearGradient id="iron" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2c130c"/><stop offset="1" stop-color="#5a1f10"/></linearGradient>
    <radialGradient id="molten" cx=".5" cy=".7" r=".7"><stop offset="0" stop-color="#ffe3a0"/><stop offset=".5" stop-color="#f58a2c"/><stop offset="1" stop-color="#a5341a"/></radialGradient>
    <radialGradient id="halo"><stop offset=".3" stop-color="#ff8a2c" stop-opacity=".6"/><stop offset="1" stop-color="#ff8a2c" stop-opacity="0"/></radialGradient>
    <clipPath id="frame"><rect x="${F.x}" y="${F.y}" width="${F.w}" height="${F.h}" rx="7"/></clipPath>
    <clipPath id="window"><rect x="${F.x}" y="${F.y}" width="${F.w}" height="${F.h + 130}"/></clipPath>
    <clipPath id="card"><rect width="${W}" height="${H}" rx="14"/></clipPath>
    <image id="one" x="${F.x}" y="${F.y}" width="${F.w}" height="${F.h}" preserveAspectRatio="xMidYMid slice" href="${embed(slug, 1)}"/>
    <image id="two" x="${F.x}" y="${F.y}" width="${F.w}" height="${F.h}" preserveAspectRatio="xMidYMid slice" href="${embed(slug, 2)}"/>
  </defs>
  <g clip-path="url(#card)">
    <rect width="${W}" height="${H}" fill="url(#bg)"/>
    <rect width="${W}" height="${H}" fill="url(#glow)"/>
    ${chain(70, -4, 70, F.y + 2, 0, 0.7, 0)}${chain(W - 70, -4, W - 70, F.y + 2, 0, 0.7, 0)}
  </g>

  <!-- pictures -->
  <g clip-path="url(#frame)">
    <use href="#one"/>
    ${uncover("b", "two")}
    ${uncover("a", "one")}
    ${embers}
  </g>
  ${blazes(edge, 3)}
  <rect x="${F.x}" y="${F.y}" width="${F.w}" height="${F.h}" rx="7" fill="none" stroke="#2c120b" stroke-width="4"/>
  <rect class="heat" x="${F.x}" y="${F.y}" width="${F.w}" height="${F.h}" rx="7" fill="none" stroke="#ff9a45" stroke-width="1.3"/>
  ${medal(W - 50, BOTTOM + 8)}

  <!-- name -->
  <g transform="translate(20 246)">
    <rect width="46" height="46" rx="11" fill="url(#iron)" stroke="#c4652a" stroke-width="1"/>
    <g transform="translate(9 9) scale(1.167)" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${icon}" stroke="#ff7a22" stroke-opacity=".35" stroke-width="4"/><path d="${icon}" stroke="#ffd48a" stroke-width="1.6"/></g>
  </g>
  <text x="80" y="267" font-family="${SERIF}" font-size="25" font-weight="700" fill="url(#gold)">${esc(title)}</text>
  <text x="80" y="288" font-family="${SANS}" font-size="13.5" fill="#ff9450">${esc(tech)}</text>
  <text font-family="${SANS}" font-size="15" fill="#f3e2d6">${text.map((line, i) => `<tspan x="21" y="${314 + i * 20}">${esc(line)}</tspan>`).join("")}</text>
</svg>
`;
}

fs.mkdirSync(outDir, { recursive: true });
PROJECTS.forEach((p, i) => {
  const svg = card(p, i);
  fs.writeFileSync(path.join(outDir, `${p.slug}.svg`), svg);
  console.log(`assets/projects/${p.slug}.svg (${Math.round(svg.length / 1024)} KB)`);
});
