// Draws the profile's own stat cards in the header's style (maroon, gold, teal gem): assets/cards/*.svg.
//   GITHUB_TOKEN=… node scripts/cards/generate.mjs [login]
//   node scripts/cards/generate.mjs --fixture data.json      (draw from saved data, no network)
//   node scripts/cards/generate.mjs --save data.json [login] (also keep the fetched data)
// Public data only: it works with the token every GitHub Actions run already has. No dependencies.
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..", "..");
const outDir = path.join(root, "assets", "cards");
const TZ = "Asia/Jakarta";
const TZ_OFFSET_H = 7;

// ---------- theme ----------

const C = {
  bg1: "#1c0f07",
  bg2: "#2a0d0a",
  bg3: "#0d0705",
  gold: "#F0C060",
  goldDeep: "#C8892A",
  cream: "#F5E6C8",
  muted: "#B08968",
  teal: "#46C7D0",
  tealLight: "#9FF3F7",
  empty: "#2b1a12",
};
const SERIF = "Georgia,'Times New Roman',serif";
const SANS = "'Trebuchet MS','Segoe UI',Verdana,sans-serif";
const LANG_COLORS = ["#F0C060", "#46C7D0", "#E07A4F", "#8FD6A0", "#C9962F", "#B08968", "#9FA8E8"];
const CAL_LEVELS = ["#2b1a12", "#5c3a14", "#a06a22", "#e0a640", "#ffd98a"];

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const nf = new Intl.NumberFormat("id-ID");
const dayMonth = (iso) => new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));

/** The parts every card shares: background, frame, title with the gem, and the motion rules. */
function card(width, height, title, body, extraStyle = "") {
  return `<svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(title)}">
  <title>${esc(title)}</title>
  <style>
    /* Visible without animation; the animations only bring things in. */
    .in { animation: in .9s ease-out var(--w, 0s) backwards; }
    @keyframes in { from { opacity: 0; transform: translateY(6px); } }
    .grow { transform-box: fill-box; transform-origin: bottom; animation: grow .9s cubic-bezier(.2,.8,.2,1) var(--w, 0s) backwards; }
    @keyframes grow { from { transform: scaleY(0); } }
    .widen { transform-box: fill-box; transform-origin: left; animation: widen 1.1s cubic-bezier(.2,.8,.2,1) var(--w, 0s) backwards; }
    @keyframes widen { from { transform: scaleX(0); } }
    .twinkle { animation: twinkle 3.2s ease-in-out var(--w, 0s) infinite; }
    @keyframes twinkle { 0%, 100% { opacity: .35; } 50% { opacity: 1; } }
    ${extraStyle}
    @media (prefers-reduced-motion: reduce) { * { animation: none !important; } }
  </style>
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${C.bg1}"/><stop offset=".55" stop-color="${C.bg2}"/><stop offset="1" stop-color="${C.bg3}"/>
    </linearGradient>
    <radialGradient id="aura" cx=".5" cy="0" r=".9">
      <stop offset="0" stop-color="#8a5a1c" stop-opacity=".35"/><stop offset="1" stop-color="#2a0a0a" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#FFF1CC"/><stop offset=".5" stop-color="#F3C766"/><stop offset="1" stop-color="${C.goldDeep}"/>
    </linearGradient>
    <linearGradient id="gem" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#C9FBFD"/><stop offset=".5" stop-color="${C.teal}"/><stop offset="1" stop-color="#147A86"/>
    </linearGradient>
  </defs>
  <rect width="${width}" height="${height}" rx="16" fill="url(#bg)"/>
  <rect width="${width}" height="${height}" rx="16" fill="url(#aura)"/>
  <rect x="6" y="6" width="${width - 12}" height="${height - 12}" rx="12" fill="none" stroke="${C.gold}" stroke-opacity=".3"/>
  <g fill="none" stroke="${C.gold}" stroke-opacity=".28" stroke-width="1.1">
    <path d="M${width - 6} 44 H${width - 46} L${width - 62} 28 H${width - 120}"/>
    <path d="M${width - 6} 58 H${width - 34}"/>
  </g>
  <circle class="twinkle" cx="${width - 120}" cy="28" r="2.4" fill="${C.gold}"/>
  <circle class="twinkle" style="--w:1.4s" cx="${width - 34}" cy="58" r="2" fill="${C.teal}"/>
  <path d="M30 22 L37 32 L30 42 L23 32 Z" fill="url(#gem)" stroke="#FFF1CC" stroke-width=".8"/>
  <text x="46" y="39" font-family="${SERIF}" font-size="21" font-weight="700" fill="url(#gold)">${esc(title)}</text>
${body}
</svg>
`;
}

// ---------- data ----------

const QUERY = `query($login: String!) {
  user(login: $login) {
    login name createdAt
    followers { totalCount }
    pullRequests { totalCount }
    repositories(first: 100, ownerAffiliations: OWNER, privacy: PUBLIC, isFork: false) {
      totalCount
      nodes { name stargazerCount languages(first: 10, orderBy: { field: SIZE, direction: DESC }) { edges { size node { name } } } }
    }
    contributionsCollection {
      totalCommitContributions
      contributionCalendar { totalContributions weeks { contributionDays { date contributionCount weekday } } }
    }
  }
}`;

async function gh(url, token, init = {}) {
  const res = await fetch(url, { ...init, headers: { Authorization: `Bearer ${token}`, "User-Agent": "profile-cards", Accept: "application/vnd.github+json", ...init.headers } });
  if (res.status === 409) return []; // an empty repository has no commits
  if (!res.ok) throw new Error(`${url}: ${res.status} ${await res.text()}`);
  return res.json();
}

async function fetchData(login, token) {
  const { data, errors } = await gh("https://api.github.com/graphql", token, { method: "POST", body: JSON.stringify({ query: QUERY, variables: { login } }) });
  if (errors?.length) throw new Error(errors.map((e) => e.message).join("; "));
  const user = data.user;
  // Commit times, for the hours card: the user's own commits in their public repositories.
  const hours = Array(24).fill(0);
  for (const repo of user.repositories.nodes) {
    for (let page = 1; page <= 10; page++) {
      const commits = await gh(`https://api.github.com/repos/${login}/${repo.name}/commits?author=${login}&per_page=100&page=${page}`, token);
      for (const c of commits) {
        const at = new Date(c.commit?.author?.date ?? 0);
        hours[(at.getUTCHours() + TZ_OFFSET_H) % 24]++;
      }
      if (commits.length < 100) break;
    }
  }
  return { user, hours, today: new Date().toISOString().slice(0, 10) };
}

// ---------- numbers from the data ----------

/** Current and longest streaks from the calendar. Today may still be empty: then the streak counts up to yesterday. */
export function streaks(days, today) {
  const list = days.filter((d) => d.date <= today).sort((a, b) => a.date.localeCompare(b.date));
  let longest = { length: 0, start: null, end: null };
  let run = { length: 0, start: null };
  for (const d of list) {
    if (d.contributionCount > 0) {
      run = run.length ? { length: run.length + 1, start: run.start } : { length: 1, start: d.date };
      if (run.length > longest.length) longest = { length: run.length, start: run.start, end: d.date };
    } else run = { length: 0, start: null };
  }
  let i = list.length - 1;
  if (i >= 0 && list[i].date === today && list[i].contributionCount === 0) i--;
  let current = { length: 0, start: null, end: null };
  for (; i >= 0 && list[i].contributionCount > 0; i--) current = { length: current.length + 1, start: list[i].date, end: current.end ?? list[i].date };
  return { current, longest };
}

export function languages(repos) {
  const sizes = new Map();
  for (const r of repos) for (const e of r.languages.edges) sizes.set(e.node.name, (sizes.get(e.node.name) ?? 0) + e.size);
  const total = [...sizes.values()].reduce((a, b) => a + b, 0) || 1;
  const sorted = [...sizes.entries()].sort((a, b) => b[1] - a[1]);
  const top = sorted.slice(0, 6).map(([name, size]) => ({ name, share: size / total }));
  const rest = sorted.slice(6).reduce((a, [, size]) => a + size, 0);
  // A sliver that would read 0,0% is left out.
  if (rest / total >= 0.0005) top.push({ name: "Lainnya", share: rest / total });
  return top;
}

// ---------- cards ----------

function summaryCard({ user, today }) {
  const days = user.contributionsCollection.contributionCalendar.weeks.flatMap((w) => w.contributionDays);
  const { current, longest } = streaks(days, today);
  const total = user.contributionsCollection.contributionCalendar.totalContributions;
  const first = days.find((d) => d.contributionCount > 0)?.date;
  const stars = user.repositories.nodes.reduce((a, r) => a + r.stargazerCount, 0);
  const range = (s) => (s.length ? (s.start === s.end ? dayMonth(s.start) : `${dayMonth(s.start)} – ${dayMonth(s.end)}`) : "belum ada");
  const R = 44;
  const circ = 2 * Math.PI * R;
  const ringFill = Math.min(1, current.length / Math.max(7, longest.length || 1));

  const big = (x, value, label, sub, w) => `  <g class="in" style="--w:${w}s" text-anchor="middle">
    <text x="${x}" y="128" font-family="${SERIF}" font-size="36" font-weight="700" fill="${C.cream}">${esc(value)}</text>
    <text x="${x}" y="168" font-family="${SANS}" font-size="13" letter-spacing="1.5" fill="${C.gold}">${esc(label)}</text>
    <text x="${x}" y="188" font-family="${SANS}" font-size="11.5" fill="${C.muted}">${esc(sub)}</text>
  </g>`;

  // Weekly totals over the year, as a gold area.
  const weeks = user.contributionsCollection.contributionCalendar.weeks.map((w) => w.contributionDays.reduce((a, d) => a + d.contributionCount, 0));
  const max = Math.max(1, ...weeks);
  const [x0, x1, y0, y1] = [600, 966, 196, 112];
  const pts = weeks.map((v, i) => [x0 + ((x1 - x0) * i) / Math.max(1, weeks.length - 1), y0 - ((y0 - y1) * v) / max]);
  const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const area = `${line} L${x1} ${y0} L${x0} ${y0} Z`;
  const peak = pts[weeks.indexOf(max)];

  const mini = (x, value, label, w) => `<g class="in" style="--w:${w}s"><text x="${x}" y="80" font-family="${SERIF}" font-size="20" font-weight="700" fill="${C.cream}">${esc(value)}</text><text x="${x}" y="97" font-family="${SANS}" font-size="11" letter-spacing="1" fill="${C.muted}">${esc(label)}</text></g>`;

  const body = `  <text x="46" y="58" font-family="${SANS}" font-size="12" fill="${C.muted}">@${esc(user.login)} · setahun terakhir · data publik</text>
  <line x1="560" y1="66" x2="560" y2="196" stroke="${C.gold}" stroke-opacity=".22"/>
${big(110, nf.format(total), "KONTRIBUSI", first ? `${dayMonth(first)} – sekarang` : "setahun terakhir", 0.1)}
  <g transform="translate(290 122)">
    <circle r="${R}" fill="none" stroke="${C.empty}" stroke-width="7"/>
    <circle class="ring" r="${R}" fill="none" stroke="url(#gold)" stroke-width="7" stroke-linecap="round" transform="rotate(-90)" stroke-dasharray="${(circ * ringFill).toFixed(1)} ${circ.toFixed(1)}"/>
    <path class="twinkle" d="M0 -${R + 17} L5 -${R + 10} L0 -${R + 3} L-5 -${R + 10} Z" fill="url(#gem)"/>
    <text class="in" style="--w:.3s" y="12" text-anchor="middle" font-family="${SERIF}" font-size="34" font-weight="700" fill="${C.cream}">${current.length}</text>
  </g>
  <g class="in" style="--w:.4s" text-anchor="middle">
    <text x="290" y="188" font-family="${SANS}" font-size="13" letter-spacing="1.5" fill="${C.teal}">STREAK SEKARANG</text>
    <text x="290" y="205" font-family="${SANS}" font-size="11.5" fill="${C.muted}">${esc(current.length ? `hari · ${range(current)}` : "mulai lagi hari ini")}</text>
  </g>
${big(460, String(longest.length), "STREAK TERPANJANG", longest.length ? `hari · ${range(longest)}` : "belum ada", 0.5)}
  ${mini(600, nf.format(user.repositories.totalCount), "REPO PUBLIK", 0.2)}
  ${mini(700, nf.format(user.contributionsCollection.totalCommitContributions), "COMMIT", 0.3)}
  ${mini(790, nf.format(user.pullRequests.totalCount), "PULL REQUEST", 0.4)}
  ${mini(900, nf.format(stars), "BINTANG", 0.5)}
  <path class="in" style="--w:.6s" d="${area}" fill="${C.gold}" fill-opacity=".18"/>
  <path class="draw" d="${line}" fill="none" stroke="url(#gold)" stroke-width="2" stroke-linejoin="round"/>
  <circle class="twinkle" cx="${peak[0].toFixed(1)}" cy="${peak[1].toFixed(1)}" r="3.5" fill="${C.tealLight}"/>
  <text x="${x1}" y="214" text-anchor="end" font-family="${SANS}" font-size="10.5" fill="${C.muted}">kontribusi per minggu</text>`;
  const style = `.ring { animation: ring 1.6s cubic-bezier(.2,.8,.2,1) .3s backwards; }
    @keyframes ring { from { stroke-dasharray: 0 ${circ.toFixed(1)}; } }
    .draw { stroke-dasharray: 1400; stroke-dashoffset: 0; animation: draw 2s ease-out .5s backwards; }
    @keyframes draw { from { stroke-dashoffset: 1400; } }`;
  return card(1000, 230, "Statistik GitHub", body, style);
}

function languagesCard({ user }) {
  const langs = languages(user.repositories.nodes);
  let x = 30;
  const bar = langs
    .map((l, i) => {
      const w = Math.max(2, 435 * l.share);
      const seg = `<rect class="widen" style="--w:${(0.1 + i * 0.12).toFixed(2)}s" x="${x.toFixed(1)}" y="64" width="${w.toFixed(1)}" height="14" fill="${LANG_COLORS[i % LANG_COLORS.length]}"/>`;
      x += w;
      return seg;
    })
    .join("\n  ");
  const items = langs
    .map((l, i) => {
      const cx = i % 2 ? 260 : 34;
      const cy = 112 + Math.floor(i / 2) * 32;
      return `<g class="in" style="--w:${(0.3 + i * 0.08).toFixed(2)}s"><circle cx="${cx}" cy="${cy - 4}" r="6" fill="${LANG_COLORS[i % LANG_COLORS.length]}"/><text x="${cx + 14}" y="${cy}" font-family="${SANS}" font-size="14" fill="${C.cream}">${esc(l.name)}</text><text x="${cx + 190}" y="${cy}" text-anchor="end" font-family="${SANS}" font-size="13" fill="${C.muted}">${(l.share * 100).toFixed(1).replace(".", ",")}%</text></g>`;
    })
    .join("\n  ");
  const body = `  <clipPath id="barClip"><rect x="30" y="64" width="435" height="14" rx="7"/></clipPath>
  <rect x="30" y="64" width="435" height="14" rx="7" fill="${C.empty}"/>
  <g clip-path="url(#barClip)">
  ${bar}
  </g>
  ${items}`;
  return card(495, 230, "Bahasa yang Dipakai", body);
}

function hoursCard({ hours }) {
  const max = Math.max(1, ...hours);
  const peak = hours.indexOf(max);
  const [x0, w, gap, base, top] = [34, 15, 3.2, 186, 76];
  const bars = hours
    .map((v, h) => {
      const height = Math.max(v ? 3 : 1.5, ((base - top) * v) / max);
      const color = h === peak ? C.teal : v ? C.gold : C.empty;
      return `<rect class="grow" style="--w:${(0.1 + h * 0.03).toFixed(2)}s" x="${(x0 + h * (w + gap)).toFixed(1)}" y="${(base - height).toFixed(1)}" width="${w}" height="${height.toFixed(1)}" rx="3" fill="${color}"${h === peak ? "" : ` fill-opacity="${v ? 0.85 : 1}"`}/>`;
    })
    .join("\n  ");
  const labels = [0, 6, 12, 18, 23]
    .map((h) => `<text x="${(x0 + h * (w + gap) + w / 2).toFixed(1)}" y="204" text-anchor="middle" font-family="${SANS}" font-size="11" fill="${C.muted}">${String(h).padStart(2, "0")}</text>`)
    .join("");
  const total = hours.reduce((a, b) => a + b, 0);
  const body = `  <text x="46" y="58" font-family="${SANS}" font-size="12" fill="${C.muted}">${total ? `Paling sering pukul ${String(peak).padStart(2, "0")}.00–${String((peak + 1) % 24).padStart(2, "0")}.00 WIB · ${nf.format(total)} commit` : "Belum ada commit publik"}</text>
  <line x1="${x0}" y1="${base + 0.5}" x2="${x0 + 24 * (w + gap) - gap}" y2="${base + 0.5}" stroke="${C.gold}" stroke-opacity=".25"/>
  ${bars}
  ${labels}`;
  return card(495, 230, "Jam Produktif (WIB)", body);
}

function calendarCard({ user }) {
  const cal = user.contributionsCollection.contributionCalendar;
  const counts = cal.weeks.flatMap((w) => w.contributionDays.map((d) => d.contributionCount)).filter((n) => n > 0).sort((a, b) => a - b);
  const q = (p) => counts[Math.floor((counts.length - 1) * p)] ?? 1;
  const cuts = [q(0.25), q(0.5), q(0.75)];
  const level = (n) => (n === 0 ? 0 : n <= cuts[0] ? 1 : n <= cuts[1] ? 2 : n <= cuts[2] ? 3 : 4);
  const [x0, y0, s, g] = [70, 92, 13, 3];
  const months = [];
  const cells = cal.weeks
    .map((w, wi) => {
      const firstDay = w.contributionDays[0]?.date;
      if (firstDay && firstDay.slice(8) <= "07" && wi > 0) months.push([wi, firstDay]);
      return w.contributionDays
        .map((d) => {
          const lv = level(d.contributionCount);
          return `<rect class="in" style="--w:${(wi * 0.012).toFixed(3)}s" x="${x0 + wi * (s + g)}" y="${y0 + d.weekday * (s + g)}" width="${s}" height="${s}" rx="3" fill="${CAL_LEVELS[lv]}"><title>${esc(dayMonth(d.date))}: ${d.contributionCount}</title></rect>`;
        })
        .join("");
    })
    .join("\n  ");
  const monthName = (iso) => new Intl.DateTimeFormat("id-ID", { month: "short", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
  const monthLabels = months.map(([wi, iso]) => `<text x="${x0 + wi * (s + g)}" y="${y0 - 8}" font-family="${SANS}" font-size="11" fill="${C.muted}">${esc(monthName(iso))}</text>`).join("");
  const dayLabels = [
    [1, "Sen"],
    [3, "Rab"],
    [5, "Jum"],
  ]
    .map(([d, t]) => `<text x="${x0 - 10}" y="${y0 + d * (s + g) + 10}" text-anchor="end" font-family="${SANS}" font-size="11" fill="${C.muted}">${t}</text>`)
    .join("");
  const lx = 1000 - 40 - 5 * (s + g) - 60;
  const legend = CAL_LEVELS.map((c, i) => `<rect x="${lx + 52 + i * (s + g)}" y="${y0 + 7 * (s + g) + 8}" width="${s}" height="${s}" rx="3" fill="${c}"/>`).join("");
  const body = `  <text x="46" y="58" font-family="${SANS}" font-size="12" fill="${C.muted}">${nf.format(cal.totalContributions)} kontribusi publik dalam setahun terakhir</text>
  ${monthLabels}${dayLabels}
  ${cells}
  <text x="${lx + 44}" y="${y0 + 7 * (s + g) + 19}" text-anchor="end" font-family="${SANS}" font-size="11" fill="${C.muted}">Sedikit</text>${legend}<text x="${lx + 52 + 5 * (s + g) + 4}" y="${y0 + 7 * (s + g) + 19}" font-family="${SANS}" font-size="11" fill="${C.muted}">Banyak</text>`;
  return card(1000, 248, "Kalender Kontribusi", body);
}

// ---------- run ----------

const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args.splice(i, 2)[1] : null;
};
const fixture = flag("--fixture");
const save = flag("--save");
let data;
if (fixture) data = JSON.parse(fs.readFileSync(fixture, "utf8"));
else {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error("GITHUB_TOKEN belum diisi.");
  const login = args[0] || process.env.GITHUB_REPOSITORY_OWNER;
  if (!login) throw new Error("Nama akun belum diberikan.");
  data = await fetchData(login, token);
  if (save) fs.writeFileSync(save, JSON.stringify(data));
}
fs.mkdirSync(outDir, { recursive: true });
const cards = { "summary.svg": summaryCard(data), "languages.svg": languagesCard(data), "hours.svg": hoursCard(data), "calendar.svg": calendarCard(data) };
for (const [name, svg] of Object.entries(cards)) {
  fs.writeFileSync(path.join(outDir, name), svg);
  console.log(`assets/cards/${name} (${(svg.length / 1024).toFixed(1)} KB)`);
}
