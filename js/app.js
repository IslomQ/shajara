import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { SUPABASE_URL, SUPABASE_KEY, TIME_ZONE } from "./config.js";
import { t, setLang, getLang, LANGS, fmtDate, fmtDay } from "./i18n.js";

const sb = createClient(SUPABASE_URL, SUPABASE_KEY);
const $ = (s, r = document) => r.querySelector(s);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem("shajara-" + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem("shajara-" + k, JSON.stringify(v)); } catch {} },
};
const reducedOS = matchMedia("(prefers-reduced-motion: reduce)").matches;
const still = () => reducedOS || store.get("motion", true) === false;

const S = {
  user: null, me: null, people: [], by: new Map(), profiles: [], requests: [], notifs: [],
  urls: new Map(), sel: null, view: { x: 0, y: 0, k: 1 }, nodes: [], W: 0, H: 0,
  drawer: null, adminTab: "requests", introDone: false, channel: null, mode: "", season: "",
  collapsed: new Set(store.get("collapsed", [])), nodeSet: new Set(), clans: [],
};
const isAdmin = () => S.me?.role === "admin" && S.me?.status === "approved";

/* =========================================================
   Language
   ========================================================= */
function applyLang() {
  setLang(store.get("lang", "uz"));
  document.title = t("app");
  document.querySelectorAll("[data-t]").forEach(el => { el.textContent = t(el.dataset.t); });
  document.querySelectorAll("[data-tp]").forEach(el => { el.placeholder = t(el.dataset.tp); });
  document.querySelectorAll("[data-ta]").forEach(el => { el.setAttribute("aria-label", t(el.dataset.ta)); el.title = t(el.dataset.ta); });
  $("#authLangs").innerHTML = langButtons();
  if (!$("#wait").hidden) showWait();
  if (S.me?.status === "approved") { render(); refreshDrawer(); }
}
const langButtons = () => LANGS.map(([k, n]) => `<button type="button" data-act="lang" data-v="${k}" class="${getLang() === k ? "on" : ""}">${n}</button>`).join("");

/* =========================================================
   Time, day / night, seasons (automatic)
   ========================================================= */
function tzNow() {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", hourCycle: "h23" })
    .formatToParts(new Date()).map(x => [x.type, x.value]));
  return { y: +p.year, m: +p.month, d: +p.day, h: +p.hour + +p.minute / 60 };
}
// Approximate sunrise / sunset in Tashkent for each month (local hours)
const SUN = [[7.9, 17.3], [7.6, 17.9], [6.9, 18.5], [6.1, 19.1], [5.3, 19.7], [4.9, 20.1], [5.1, 20.1], [5.6, 19.6], [6.2, 18.75], [6.75, 17.9], [7.3, 17.25], [7.8, 17.0]];
const seasonOf = m => (m === 12 || m <= 2) ? "winter" : m <= 5 ? "spring" : m <= 8 ? "summer" : "fall";
function updateMode() {
  const pref = store.get("theme", "auto"), n = tzNow();
  let mode = pref;
  if (pref === "auto") { const [rise, set] = SUN[n.m - 1]; mode = n.h >= rise && n.h < set ? "day" : "night"; }
  const season = store.get("seasonPreview", null) || seasonOf(n.m);   // season always follows the calendar
  const changed = mode !== S.mode || season !== S.season;
  S.mode = mode; S.season = season;
  const h = document.documentElement; h.dataset.mode = mode; h.dataset.season = season;
  $('meta[name="theme-color"]').content = mode === "day" ? "#bfe6ff" : "#03100a";
  if (changed) { initParticles(); if (S.nodes.length) render(); }
}
function applyPrefs() {
  const h = document.documentElement;
  h.dataset.text = store.get("text", "1");
  h.classList.toggle("still", still());
  if (S.me?.status === "approved") render();
}

/* =========================================================
   Sky: sun / moon, stars, clouds + seasonal particles
   (snow in winter, petals in spring, fireflies / pollen in summer, leaves in autumn)
   ========================================================= */
const sky = { c: null, x: null, stars: [], parts: [], clouds: [], w: 0, h: 0, last: 0, kind: "fly" };
const tilt = { rx: 0, ry: 0, tx: 0, ty: 0, touch: matchMedia("(hover: none)").matches };
const SKY = {
  day: { summer: ["#4fb0ef", "#bfe6ff", "#eaf8ff"], spring: ["#6cc0f4", "#cdeeff", "#f1fbff"], fall: ["#78aedb", "#d3e2ec", "#f5e7cf"], winter: ["#8fb9da", "#dbe9f4", "#f6fafd"] },
  night: { summer: ["#01040a", "#03110c", "#062417"], spring: ["#02050c", "#06121a", "#0a2219"], fall: ["#05040a", "#110c0a", "#1d1408"], winter: ["#020617", "#08142a", "#132235"] },
};
function initSky() {
  sky.c = $("#sky"); sky.x = sky.c.getContext("2d");
  const rs = () => { const dpr = Math.min(devicePixelRatio || 1, 2); sky.w = innerWidth; sky.h = innerHeight; sky.c.width = sky.w * dpr; sky.c.height = sky.h * dpr; sky.x.setTransform(dpr, 0, 0, dpr, 0, 0); drawSky(performance.now()); };
  addEventListener("resize", rs);
  for (let i = 0; i < 220; i++) sky.stars.push({ x: Math.random(), y: Math.random() * .8, r: Math.random() * 1.4 + .3, p: Math.random() * 6, s: .5 + Math.random() * 1.5 });
  for (let i = 0; i < 7; i++) sky.clouds.push({ x: Math.random(), y: .05 + Math.random() * .35, s: .6 + Math.random() * .9, v: .000015 + Math.random() * .00003 });
  initParticles(); rs();
  requestAnimationFrame(loop);
}
function initParticles() {
  sky.kind = S.season === "winter" ? "snow" : S.season === "spring" ? "petal" : S.season === "fall" ? "leaf" : S.mode === "night" ? "fly" : "pollen";
  const n = { snow: 120, petal: 34, leaf: 30, fly: 38, pollen: 28 }[sky.kind];
  sky.parts = Array.from({ length: n }, () => ({ x: Math.random(), y: Math.random(), a: Math.random() * 6.28, p: Math.random() * 6.28, s: .4 + Math.random(), r: Math.random() }));
}
function loop(ts) {
  if (!still() || ts - sky.last > 1000) { drawSky(ts); sky.last = ts; }
  animateTilt(ts);
  requestAnimationFrame(loop);
}
function drawSky(ts) {
  const { x: g, w, h } = sky; if (!g) return;
  const tt = ts / 1000, night = S.mode === "night", move = !still();
  const ox = -tilt.ry * 3, oy = tilt.rx * 3;
  const cols = SKY[night ? "night" : "day"][S.season] || SKY.night.summer;
  const bg = g.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, cols[0]); bg.addColorStop(.62, cols[1]); bg.addColorStop(1, cols[2]);
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  if (night) {
    for (const s of sky.stars) {
      g.globalAlpha = .35 + .65 * Math.abs(Math.sin(tt * s.s + s.p)); g.fillStyle = "#eaffef";
      g.beginPath(); g.arc(s.x * w + ox, s.y * h + oy, s.r, 0, 7); g.fill();
    }
    g.globalAlpha = 1;
    const mx = w * .14 + ox * 1.5, my = h * .16 + oy * 1.5, mg = g.createRadialGradient(mx, my, 10, mx, my, 120);
    mg.addColorStop(0, "rgba(220,255,230,.35)"); mg.addColorStop(1, "rgba(220,255,230,0)");
    g.fillStyle = mg; g.beginPath(); g.arc(mx, my, 120, 0, 7); g.fill();
    g.save(); g.beginPath(); g.arc(mx, my, 26, 0, 7); g.clip();
    g.fillStyle = "#f1fff4"; g.beginPath(); g.rect(mx - 30, my - 30, 60, 60); g.moveTo(mx + 34, my - 7); g.arc(mx + 11, my - 7, 23, 0, Math.PI * 2, true); g.fill("evenodd"); g.restore();
  } else {
    const sx = w * .86 + ox * 1.5, sy = h * .14 + oy * 1.5, sg = g.createRadialGradient(sx, sy, 10, sx, sy, 220);
    const warm = S.season === "winter" ? "255,252,235" : "255,245,190";
    sg.addColorStop(0, `rgba(${warm},.95)`); sg.addColorStop(.25, `rgba(${warm},.45)`); sg.addColorStop(1, `rgba(${warm},0)`);
    g.fillStyle = sg; g.beginPath(); g.arc(sx, sy, 220, 0, 7); g.fill();
    g.fillStyle = "#fff9d8"; g.beginPath(); g.arc(sx, sy, 38, 0, 7); g.fill();
    g.fillStyle = S.season === "winter" ? "rgba(240,246,252,.9)" : "rgba(255,255,255,.85)";
    for (const c of sky.clouds) {
      if (move) c.x += c.v * 16; if (c.x > 1.2) c.x = -.2;
      const cx = c.x * w + ox * 2, cy = c.y * h + oy * 2, s = c.s * 40;
      g.beginPath(); g.arc(cx, cy, s, 0, 7); g.arc(cx + s * 1.1, cy + s * .2, s * .8, 0, 7); g.arc(cx - s * 1.1, cy + s * .25, s * .75, 0, 7); g.arc(cx + s * .3, cy - s * .5, s * .7, 0, 7); g.fill();
    }
  }
  const kind = sky.kind;
  for (const f of sky.parts) {
    if (kind === "snow") {
      if (move) { f.y += .0009 * f.s; f.x += Math.sin(tt * .8 + f.p) * .0004; }
      if (f.y > 1.02) { f.y = -.02; f.x = Math.random(); }
      g.fillStyle = `rgba(255,255,255,${.55 + f.r * .4})`;
      g.beginPath(); g.arc(f.x * w + ox * 4, f.y * h + oy * 4, 1.2 + f.r * 2.6, 0, 7); g.fill();
    } else if (kind === "petal" || kind === "leaf") {
      if (move) { f.y += .0006 * f.s; f.x += .0004 * f.s + Math.sin(tt + f.p) * .0004; f.a += .02 * f.s; }
      if (f.y > 1.02) { f.y = -.02; f.x = Math.random() * 1.1 - .1; } if (f.x > 1.05) f.x = -.05;
      g.save(); g.translate(f.x * w + ox * 4, f.y * h + oy * 4); g.rotate(f.a); g.scale(1, Math.abs(Math.sin(f.a * 1.3)) * .8 + .2);
      g.globalAlpha = night ? .6 : .92;
      g.fillStyle = kind === "petal" ? (f.r < .5 ? "#ffc6da" : "#fff0f5") : ["#e0892a", "#c9471f", "#f2c14e", "#a8521c"][Math.floor(f.r * 4)];
      g.beginPath(); g.ellipse(0, 0, kind === "petal" ? 4 : 6.5, kind === "petal" ? 2.6 : 3.4, 0, 0, 7); g.fill(); g.restore(); g.globalAlpha = 1;
    } else {
      if (move) { f.a += Math.sin(tt * .7 + f.p) * .04; f.x += Math.cos(f.a) * .0005 * f.s; f.y += Math.sin(f.a) * .00035 * f.s; }
      if (f.x < -.05) f.x = 1.05; if (f.x > 1.05) f.x = -.05; if (f.y < .2) f.y = 1; if (f.y > 1.02) f.y = .2;
      const fx = f.x * w + ox * 4, fy = f.y * h + oy * 4, pulse = .4 + .6 * Math.abs(Math.sin(tt * 1.6 + f.p));
      const r = kind === "fly" ? 9 : 4, fg = g.createRadialGradient(fx, fy, 0, fx, fy, r);
      fg.addColorStop(0, kind === "fly" ? `rgba(200,255,140,${pulse})` : `rgba(255,255,230,${pulse * .9})`); fg.addColorStop(1, "rgba(200,255,140,0)");
      g.fillStyle = fg; g.beginPath(); g.arc(fx, fy, r, 0, 7); g.fill();
    }
  }
}
function animateTilt(ts) {
  if (still()) { tilt.tx = tilt.ty = 0; }
  else if (tilt.touch) { tilt.tx = Math.sin(ts / 3200) * 2.2; tilt.ty = Math.cos(ts / 4100) * 1.2; }
  if (pan.on) return;   // hold still while pressing
  const nx = tilt.rx + (tilt.ty - tilt.rx) * .06, ny = tilt.ry + (tilt.tx - tilt.ry) * .06;
  if (Math.abs(nx - tilt.rx) + Math.abs(ny - tilt.ry) < .0005) return;
  tilt.rx = nx; tilt.ry = ny;
  $("#tilt").style.transform = `rotateX(${tilt.rx.toFixed(3)}deg) rotateY(${tilt.ry.toFixed(3)}deg)`;
}
addEventListener("pointermove", e => {
  if (e.pointerType !== "mouse" || pan.on || still()) return;
  tilt.tx = (e.clientX / innerWidth - .5) * 5; tilt.ty = -(e.clientY / innerHeight - .5) * 3.5;
});

/* =========================================================
   Tree data helpers
   ========================================================= */
const byBirth = (a, b) => (a.birth_date || "9999").localeCompare(b.birth_date || "9999") || a.full_name.localeCompare(b.full_name);
const hasParent = p => !!(p.parent_id && S.by.has(p.parent_id));
function spouseOf(p) {
  if (!p) return null;
  const s = p.spouse_id && S.by.get(p.spouse_id);
  return s || S.people.find(x => x.spouse_id === p.id) || null;
}
function marriedIn(p) {
  const s = spouseOf(p);
  if (!s || hasParent(p) || spouseOf(s)?.id !== p.id) return false;
  if (hasParent(s)) return true;
  if (p.gender !== s.gender) return p.gender === "f";
  return p.id > s.id;
}
const childrenOf = p => { const s = spouseOf(p); return S.people.filter(x => x.parent_id && (x.parent_id === p.id || (s && x.parent_id === s.id))).sort(byBirth); };
function descendants(id) {
  const out = new Set([id]); let grew = true;
  while (grew) { grew = false; for (const p of S.people) if (p.parent_id && out.has(p.parent_id) && !out.has(p.id)) { out.add(p.id); grew = true; } }
  return out;
}
const initials = n => esc((n || "?").trim().split(/\s+/).slice(0, 2).map(w => w[0]).join("").toUpperCase());
const photo = p => p?.photo_path ? S.urls.get(p.photo_path) : null;
const avatar = (p, cls = "av") => { const u = photo(p); return `<span class="${cls}">${u ? `<img src="${esc(u)}" alt="" loading="lazy">` : initials(p?.full_name)}</span>`; };
const yearOf = d => d ? d.slice(0, 4) : "";
const years = p => p.birth_date || p.death_date ? `${yearOf(p.birth_date) || "?"}${p.death_date ? " – " + yearOf(p.death_date) : ""}` : "";
function ageOf(p) {
  if (!p.birth_date) return null;
  const [by, bm, bd] = p.birth_date.split("-").map(Number);
  const end = p.death_date ? p.death_date.split("-").map(Number) : (n => [n.y, n.m, n.d])(tzNow());
  return end[0] - by - ((end[1] < bm || (end[1] === bm && end[2] < bd)) ? 1 : 0);
}
function nextBirthday(p) {
  if (!p.birth_date || p.death_date) return null;
  const [y, m, d] = p.birth_date.split("-").map(Number), n = tzNow();
  const today = Date.UTC(n.y, n.m - 1, n.d);
  let next = Date.UTC(n.y, m - 1, d); if (next < today) next = Date.UTC(n.y + 1, m - 1, d);
  const nd = new Date(next);
  return { days: Math.round((next - today) / 864e5), turns: nd.getUTCFullYear() - y, m, d };
}
function genOf(p) { if (p._gen && S.nodeSet.has(p.id)) return p._gen; return genOf0(p); }
function genOf0(p) { let g = 1, c = p, seen = new Set(); while (c && hasParent(c) && !seen.has(c.id)) { seen.add(c.id); c = S.by.get(c.parent_id); g++; } return marriedIn(p) ? genOf0(spouseOf(p)) : g; }

/* =========================================================
   Layout, clans & render
   ========================================================= */
const NW = 128, R = 48, SG = 22, GX = 36, PAD = 120, TOP = 90;
let NH = 178, GY = 84;
const unitOwner = p => marriedIn(p) ? spouseOf(p) : p;
function layout() {
  const ts = store.get("text", "1"), fz = ts === "3" ? 1.36 : ts === "2" ? 1.18 : 1;
  NH = Math.round(150 + 28 * fz);
  const nodes = [], seen = new Set();
  function hide(p) {
    let n = 0;
    for (const c of childrenOf(p)) {
      if (seen.has(c.id)) continue;
      seen.add(c.id); n++;
      const s = spouseOf(c); if (s && marriedIn(s) && !seen.has(s.id)) seen.add(s.id);
      n += hide(c);
    }
    return n;
  }
  function measure(p) {
    seen.add(p.id);
    const s = spouseOf(p); p._s = s && marriedIn(s) && !seen.has(s.id) ? s : null;
    if (p._s) seen.add(p._s.id);
    p._uw = p._s ? NW * 2 + SG : NW;
    p._kids = childrenOf(p).filter(c => !seen.has(c.id)).length;
    if (p._kids && S.collapsed.has(p.id)) { p._k = []; p._hidden = hide(p); }
    else { p._hidden = 0; p._k = childrenOf(p).filter(c => !seen.has(c.id)); p._k.forEach(c => seen.add(c.id)); }
    let w = 0; p._k.forEach((c, i) => { w += measure(c) + (i ? GX : 0); });
    return (p._w = Math.max(p._uw, w));
  }
  function place(p, x, d) {
    p._x = x + (p._w - p._uw) / 2; p._y = TOP + d * (NH + GY); p._d = d; p._isSp = false; nodes.push(p);
    if (p._s) { Object.assign(p._s, { _x: p._x + NW + SG, _y: p._y, _d: d, _k: [], _s: null, _kids: 0, _hidden: 0, _isSp: true }); nodes.push(p._s); }
    const tot = p._k.reduce((a, c) => a + c._w, 0) + GX * Math.max(0, p._k.length - 1);
    let cx = x + (p._w - tot) / 2;
    for (const c of p._k) { place(c, cx, d + 1); cx += c._w + GX; }
  }
  const roots = S.people.filter(p => !hasParent(p) && !marriedIn(p)).sort(byBirth);
  let x = PAD;
  const run = list => { for (const r of list) { if (seen.has(r.id)) continue; measure(r); place(r, x, 0); x += r._w + GX * 2.5; } };
  run(roots);
  run(S.people.filter(p => !seen.has(p.id)));   // anything left (broken links)
  S.nodes = nodes;
  S.nodeSet = new Set(nodes.map(n => n.id));
  const maxD = Math.max(0, ...nodes.map(n => n._d));
  S.W = Math.max(x - GX * 2.5 + PAD, 700); S.H = TOP + (maxD + 1) * (NH + GY) + 330;
}

// Each child of the eldest ancestor starts a clan (urugʻ). Hue = clan, lightness grows with every generation.
const HUES = [205, 12, 275, 42, 330, 185, 26, 245, 300, 60, 352, 160];
function clanInfo() {
  const map = new Map(); S.clans = [];
  for (const n of S.nodes) {
    const chain = []; let c = unitOwner(n), guard = 0;
    while (c && guard++ < 300) { chain.push(c); c = hasParent(c) ? S.by.get(c.parent_id) : null; }
    n._gen = chain.length;
    if (chain.length < 2) { n._clan = -1; continue; }
    const f = chain[chain.length - 2];
    if (!map.has(f.id)) { map.set(f.id, S.clans.length); S.clans.push(f); }
    n._clan = map.get(f.id);
  }
}
function clanColor(n, glow) {
  const day = S.mode === "day";
  if (n._clan < 0) return glow ? "rgba(244,201,93,.85)" : day ? "#d99a00" : "#f4c95d";
  const h = HUES[n._clan % HUES.length] + Math.floor(n._clan / HUES.length) * 17;
  const l = Math.min(84, 50 + (n._gen - 2) * 7) - (day ? 8 : 0);
  return glow ? `hsla(${h} 90% ${l}% / .8)` : `hsl(${h} ${day ? 78 : 88}% ${l}%)`;
}

function render() {
  const layer = $("#layer"), world = $("#world");
  S.by = new Map(S.people.map(p => [p.id, p]));
  const approved = S.me?.status === "approved";
  $("#empty").hidden = !approved || S.people.length > 0;
  if (!S.people.length) { layer.innerHTML = ""; S.nodes = []; drawCanopy(); refreshLegend(); return; }
  layout(); clanInfo();
  const clansOn = store.get("clans", true);
  const col = (n, gl) => clansOn ? clanColor(n, gl) : "";
  const q = $("#q").value.trim().toLowerCase();
  const hit = p => q && [p.full_name, p.place, yearOf(p.birth_date)].join(" ").toLowerCase().includes(q);
  const path = new Set();
  if (S.sel) { let c = S.by.get(S.sel), g = 0; if (c && marriedIn(c)) { path.add(c.id); c = spouseOf(c); } while (c && g++ < 300) { path.add(c.id); c = S.by.get(c.parent_id); } }
  let glow = "", lines = "", togs = "";
  const line = (d, dep, cc, cls = "") => {
    const st = `--d:${dep}${cc ? `;stroke:${cc}` : ""}`;
    glow += `<path pathLength="1" class="glow" style="${st}" d="${d}"/>`;
    lines += `<path pathLength="1" class="${cls}" style="${st}" d="${d}"/>`;
  };
  for (const p of S.nodes) {
    if (p._s) {
      const y = p._y + R, x1 = p._x + NW / 2 + R + 4, x2 = p._s._x + NW / 2 - R - 4, mx = (x1 + x2) / 2;
      line(`M${x1} ${y}H${x2}`, p._d, col(p));
      lines += `<path class="heart" transform="translate(${mx} ${y - 1}) scale(.8)" d="M0 6C-9 0-9-7-4-8c2 0 3 1 4 3 1-2 2-3 4-3 5 1 5 8-4 14z"/>`;
    }
    const sx = p._s ? p._x + NW + SG / 2 : p._x + NW / 2;
    if (p._kids) {
      const closed = S.collapsed.has(p.id);
      togs += `<button class="tog ${closed ? "closed" : ""}" data-act="fold" data-id="${esc(p.id)}" style="left:${sx - (closed ? 26 : 17)}px;top:${p._y + NH + 2}px;${clansOn ? `--cc:${col(p)}` : ""}" title="${esc(closed ? t("unfold", { n: p._hidden }) : t("fold"))}" aria-label="${esc(closed ? t("unfold", { n: p._hidden }) : t("fold"))}">${closed ? "+" + p._hidden : "−"}</button>`;
    }
    if (p._k?.length) {
      const sy = p._s ? p._y + R + 8 : p._y + NH, by = p._y + NH + GY / 2 + 2;
      for (const c of p._k) {
        const cx = c._x + NW / 2, hl = path.has(c.id) && (path.has(p.id) || (p._s && path.has(p._s.id)));
        const r = Math.min(14, Math.abs(cx - sx) / 2), dir = cx > sx ? 1 : -1;
        const d = Math.abs(cx - sx) < 1 ? `M${sx} ${sy}V${c._y - 4}` : `M${sx} ${sy}V${by - r}Q${sx} ${by} ${sx + dir * r} ${by}H${cx - dir * r}Q${cx} ${by} ${cx} ${by + r}V${c._y - 4}`;
        line(d, p._d + .5, col(c), hl ? "hl" : "");
      }
    }
  }
  // blood relatives married to each other (both shown in their own family)
  for (const p of S.nodes) {
    const s = spouseOf(p); if (!s || p._s || s._s === p || p.id > s.id || !S.nodeSet.has(s.id)) continue;
    const x1 = p._x + NW / 2, x2 = s._x + NW / 2, y1 = p._y, y2 = s._y, top = Math.min(y1, y2) - 60;
    lines += `<path class="wed" d="M${x1} ${y1}C${x1} ${top},${x2} ${top},${x2} ${y2}"/>`;
  }
  const meId = S.me?.person_id;
  const nodes = S.nodes.map(p => {
    const nb = nextBirthday(p), u = photo(p);
    const cls = ["pn", p.gender, p.death_date ? "dead" : "", p.id === meId ? "me" : "", p.id === S.sel ? "on" : "", hit(p) ? "hit" : "", q && !hit(p) ? "dim" : ""].join(" ");
    const cc = clansOn ? `;--cc:${col(p)};--cg:${col(p, true)}` : "";
    return `<button class="${cls}" data-id="${esc(p.id)}" style="left:${p._x}px;top:${p._y}px;--d:${p._d}${cc}" aria-label="${esc(p.full_name)}">
      <span class="ring">${u ? `<img src="${esc(u)}" alt="" draggable="false" loading="lazy">` : `<i>${initials(p.full_name)}</i>`}${nb && nb.days === 0 ? '<em class="cake">🎂</em>' : ""}</span>
      <span class="lbl"><b>${esc(p.full_name)}</b><small>${esc(years(p))}</small></span></button>`;
  }).join("");
  world.style.width = S.W + "px"; world.style.height = S.H + "px";
  world.classList.toggle("intro", !S.introDone && !still());
  layer.innerHTML = `<svg class="links" width="${S.W}" height="${S.H}">${glow}${lines}</svg>` + nodes + togs;
  drawCanopy();
  refreshLegend();
  if (!S.introDone) {
    S.introDone = true; fit();
    // big family: start at "me" at a readable size instead of a tiny overview
    if (S.nodes.length > 60 && S.nodeSet.has(S.me?.person_id)) { applyView(); centerOn(S.me.person_id); }
    setTimeout(() => world.classList.remove("intro"), 4000);
  }
  applyView();
}
function refreshLegend() {
  const el = $("#legend");
  if (!S.nodes.length || !store.get("clans", true) || (S.clans?.length || 0) < 2) { el.hidden = true; return; }
  el.hidden = false; el.setAttribute("aria-label", t("clans"));
  el.innerHTML = S.clans.map((f, i) => `<button data-act="open" data-id="${esc(f.id)}"><i style="--c1:${clanColor({ _clan: i, _gen: 2 })};--c2:${clanColor({ _clan: i, _gen: 6 })}"></i>${esc(f.full_name)}</button>`).join("");
}
function toggleFold(id) {
  S.collapsed.has(id) ? S.collapsed.delete(id) : S.collapsed.add(id);
  store.set("collapsed", [...S.collapsed]);
  render(); refreshDrawer();
}
function revealPerson(id) {   // open folded branches so this person is visible
  let c = S.by.get(id), g = 0;
  if (c && marriedIn(c)) c = spouseOf(c);
  while (c && hasParent(c) && g++ < 300) {
    const par = S.by.get(c.parent_id);
    S.collapsed.delete(par.id); const ps = spouseOf(par); if (ps) S.collapsed.delete(ps.id);
    c = par;
  }
  store.set("collapsed", [...S.collapsed]);
}

/* ---------- The tree itself: drawn once on a canvas (fast even for 500+ people) ---------- */
const PAL = {
  summer: { l1: "#2f7d32", l2: "#4caf50", l3: "#1d5a22", hi: "#8fd16a", ex: "#3f9a3a", hill: "#6dbb4c", hill2: "#4a9634", grass: "#86c95f", trunk: "#5a3d22", trunk2: "#8a6038", flowers: ["#ffffff", "#ffe066"] },
  spring: { l1: "#43a047", l2: "#7cc95f", l3: "#2e7d32", hi: "#c5ee93", ex: "#f8b4cf", hill: "#7fca5c", hill2: "#56a33f", grass: "#a3dc76", trunk: "#5a3d22", trunk2: "#8a6038", flowers: ["#ffffff", "#ffd84d", "#f8b4cf", "#c9a6ff"] },
  fall:   { l1: "#b8571d", l2: "#e39a33", l3: "#80301a", hi: "#f6d05c", ex: "#c93a22", hill: "#b2a04e", hill2: "#86733a", grass: "#cdb25c", trunk: "#4a3220", trunk2: "#76502f", flowers: ["#e39a33", "#c93a22", "#f6d05c", "#a8521c"] },
  winter: { l1: "#2b5747", l2: "#3f7060", l3: "#1b3f31", hi: "#6f998a", ex: "#ffffff", hill: "#f4f9fd", hill2: "#d3e2ee", grass: "#ffffff", trunk: "#4a3527", trunk2: "#6e5040", flowers: [] },
};
function mix(a, b, k) {
  const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), A = p(a), B = p(b);
  return "#" + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, "0")).join("");
}
const hexA = (h, a) => { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
function prng(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
function drawCanopy() {
  const cv = $("#canopy");
  if (!S.nodes.length) { cv.width = cv.height = 0; cv.dataset.key = ""; return; }
  const key = [S.W, S.H, S.season, S.mode, S.nodes.length, Math.round(S.nodes.reduce((a, n) => a + n._x * 3 + n._y, 0))].join("|");
  if (cv.dataset.key === key) return; cv.dataset.key = key;
  const M = 420, W = S.W, H = S.H, CW = W + 2 * M, CH = H + 2 * M;   // extra margin so leaves and hill are never cut off
  const sc = Math.min(1.5, 8192 / CW, 4096 / CH, Math.sqrt(30e6 / (CW * CH)));
  cv.width = Math.ceil(CW * sc); cv.height = Math.ceil(CH * sc);
  Object.assign(cv.style, { width: CW + "px", height: CH + "px", left: -M + "px", top: -M + "px" });
  const g = cv.getContext("2d"); g.setTransform(sc, 0, 0, sc, M * sc, M * sc);
  const night = S.mode === "night", base = PAL[S.season] || PAL.summer, P = {};
  for (const k in base) {
    const dark = c => !night ? c : mix(c, "#03120b", S.season === "winter" && /^#f|^#d|^#ffffff/.test(c) ? .42 : S.season === "fall" ? .42 : .5);
    P[k] = Array.isArray(base[k]) ? base[k].map(dark) : dark(base[k]);
  }
  const rnd = prng(S.nodes.length * 97 + 7), cx0 = W / 2, groundY = H - 120;
  const pts = S.nodes.map(n => [n._x + NW / 2, n._y + R + 14]);
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [x, y] of pts) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }

  // hill + grass
  const rx = Math.max((maxX - minX) * .62 + 320, 520), ry = 170, hy = groundY + 150;
  let gr = g.createLinearGradient(0, hy - ry, 0, hy + ry); gr.addColorStop(0, P.hill); gr.addColorStop(.55, P.hill2); gr.addColorStop(1, P.hill2);
  g.fillStyle = gr; g.beginPath(); g.ellipse(cx0, hy, rx, ry, 0, 0, 7); g.fill();
  const top = x => hy - ry * Math.sqrt(Math.max(0, 1 - ((x - cx0) / rx) ** 2));
  if (S.season === "winter") {
    g.fillStyle = hexA(night ? "#8fb0c8" : "#b9cfe0", .5); g.beginPath(); g.ellipse(cx0 + 30, groundY + 30, 260, 34, 0, 0, 7); g.fill();
    g.fillStyle = "rgba(255,255,255,.8)";
    for (let i = 0; i < rx / 3; i++) { const x = cx0 + (rnd() * 2 - 1) * rx * .95, y = top(x) + 6 + rnd() * 130; g.fillRect(x, y, 2, 2); }
  } else {
    for (const [c, off, len] of [[P.hill2, 0, 1], [P.grass, 3, .8]]) {
      g.strokeStyle = c; g.lineWidth = 1.7; g.beginPath();
      for (let x = cx0 - rx + 24 + off; x < cx0 + rx - 24; x += 5) {
        const y = top(x) + 7 + rnd() * 5, hh = (9 + rnd() * 18) * len, lean = (rnd() - .5) * 12;
        g.moveTo(x, y); g.quadraticCurveTo(x + lean * .3, y - hh * .6, x + lean, y - hh);
      }
      for (let i = 0; i < rx / 2; i++) {
        const x = cx0 + (rnd() * 2 - 1) * rx * .9, y = top(x) + 25 + rnd() * 120;
        for (let j = 0; j < 3; j++) { const bx = x + j * 3; g.moveTo(bx, y); g.quadraticCurveTo(bx + 1, y - 5, bx + (j - 1) * 3, y - 9 - rnd() * 5); }
      }
      g.stroke();
    }
    if (P.flowers.length) {
      const n = S.season === "summer" ? rx / 8 : rx / 3;
      for (let i = 0; i < n; i++) {
        const x = cx0 + (rnd() * 2 - 1) * rx * .9, y = top(x) + 14 + rnd() * 120;
        g.fillStyle = P.flowers[Math.floor(rnd() * P.flowers.length)];
        if (S.season === "fall") { g.beginPath(); g.ellipse(x, y, 5, 2.6, rnd() * 3, 0, 7); g.fill(); }
        else { g.beginPath(); g.arc(x, y, 2.4, 0, 7); g.fill(); }
      }
    }
  }

  // trunk, roots, branches
  const tw = Math.min(230, Math.max(70, (maxX - minX) * .06)), ty = (minY + maxY) / 2;
  const bark = g.createLinearGradient(cx0 - tw, 0, cx0 + tw, 0);
  bark.addColorStop(0, P.trunk); bark.addColorStop(.42, P.trunk2); bark.addColorStop(1, P.trunk);
  g.fillStyle = bark; g.beginPath();
  g.moveTo(cx0 - tw * .4, ty); g.bezierCurveTo(cx0 - tw * .45, ty + (groundY - ty) * .5, cx0 - tw * .55, groundY - 50, cx0 - tw * 1.5, groundY + 14);
  g.quadraticCurveTo(cx0, groundY - 6, cx0 + tw * 1.5, groundY + 14);
  g.bezierCurveTo(cx0 + tw * .55, groundY - 50, cx0 + tw * .45, ty + (groundY - ty) * .5, cx0 + tw * .4, ty); g.closePath(); g.fill();
  g.strokeStyle = "rgba(0,0,0,.2)"; g.lineWidth = 2.2;
  for (let i = 0; i < 8; i++) {
    const x = cx0 + (i / 7 - .5) * tw * .6; g.beginPath(); g.moveTo(x, ty + 60);
    g.bezierCurveTo(x + (rnd() - .5) * 14, ty + (groundY - ty) * .45, x + (rnd() - .5) * 18, groundY - 90, cx0 + (x - cx0) * 2.4, groundY + 6); g.stroke();
  }
  g.lineCap = "round"; g.strokeStyle = P.trunk;
  const br = (x1, y1, x2, y2, w) => { g.lineWidth = w; g.beginPath(); g.moveTo(x1, y1); g.quadraticCurveTo((x1 + x2) / 2 + (rnd() - .5) * 60, Math.max(y1, y2) - 10, x2, y2); g.stroke(); };
  let nb = 0;
  for (const n of S.nodes) if (n._d <= 2 && !n._isSp && nb++ < 80) br(cx0, ty + 40, n._x + NW / 2, n._y + R + 30, Math.max(6, tw * .3 * (1 - n._d * .28)));

  // foliage: soft masses, then thousands of small leaves
  for (const [x, y] of pts) for (let i = 0; i < 3; i++) {
    const bx = x + (rnd() - .5) * 150, by = y + (rnd() - .5) * 110, r = 100 + rnd() * 70;
    const lg = g.createRadialGradient(bx - r * .25, by - r * .3, r * .1, bx, by, r);
    lg.addColorStop(0, i === 2 ? P.l2 : P.l1); lg.addColorStop(.72, hexA(P.l3, .95)); lg.addColorStop(1, hexA(P.l3, 0));
    g.fillStyle = lg; g.beginPath(); g.arc(bx, by, r, 0, 7); g.fill();
  }
  const nT = Math.min(5200, Math.max(420, pts.length * 11)), leafCols = [P.l1, P.l2, P.l2, P.hi, P.l3];
  for (let i = 0; i < nT; i++) {
    const [x, y] = pts[Math.floor(rnd() * pts.length)], a = rnd() * 6.283, d = 30 + rnd() * 165;
    const cx = x + Math.cos(a) * d, cy = y + Math.sin(a) * d * .8, lit = Math.sin(a) < -.15;
    for (let j = 0; j < 6; j++) {
      const lx = cx + (rnd() - .5) * 28, ly = cy + (rnd() - .5) * 22, rr = 5.5 + rnd() * 6;
      g.fillStyle = lit && rnd() < .55 ? P.hi : leafCols[Math.floor(rnd() * leafCols.length)];
      g.beginPath(); g.ellipse(lx, ly, rr, rr * .5, rnd() * 3.14, 0, 7); g.fill();
    }
    if (S.season === "spring" && rnd() < .3) {
      for (let j = 0; j < 5; j++) { g.fillStyle = j % 2 ? "#ffffff" : P.ex; g.beginPath(); g.arc(cx + (rnd() - .5) * 22, cy + (rnd() - .5) * 18, 2.6 + rnd() * 2, 0, 7); g.fill(); }
    } else if (S.season === "winter" && lit) {
      g.fillStyle = P.ex; g.beginPath(); g.ellipse(cx, cy - 9, 15 + rnd() * 9, 5.5 + rnd() * 3, (rnd() - .5) * .4, 0, 7); g.fill();
    } else if (S.season === "fall" && rnd() < .35) {
      g.fillStyle = P.ex; for (let j = 0; j < 3; j++) { g.beginPath(); g.ellipse(cx + (rnd() - .5) * 24, cy + (rnd() - .5) * 18, 6, 3.2, rnd() * 3, 0, 7); g.fill(); }
    }
  }
}

/* =========================================================
   Pan / zoom
   ========================================================= */
const pan = { on: false, moved: false, last: null, pts: new Map(), pinch: 0 };
const applyView = () => { $("#world").style.transform = `translate(${S.view.x}px,${S.view.y}px) scale(${S.view.k})`; };
function fit() {
  const st = $("#stage"), top = ($("#top").offsetHeight || 70) + 10, w = st.clientWidth, h = st.clientHeight - top - 70;
  if (!S.W) return;
  const k = Math.max(.15, Math.min(w / S.W, h / S.H, 1.1) * .96);
  S.view = { k, x: (w - S.W * k) / 2, y: top + (h - S.H * k) / 2 }; applyView();
}
function zoom(f, cx, cy) {
  const st = $("#stage"); cx ??= st.clientWidth / 2; cy ??= st.clientHeight / 2;
  const k = Math.min(2.5, Math.max(.12, S.view.k * f));
  S.view.x = cx - (cx - S.view.x) * k / S.view.k; S.view.y = cy - (cy - S.view.y) * k / S.view.k; S.view.k = k; applyView();
}
function centerOn(id) {
  const n = S.nodes.find(x => x.id === id); if (!n) return;
  const st = $("#stage"), dw = !$("#drawer").hidden && innerWidth > 700 ? 440 : 0;
  S.view.k = Math.max(S.view.k, .75);
  S.view.x = (st.clientWidth - dw) / 2 - (n._x + NW / 2) * S.view.k;
  S.view.y = (innerWidth > 700 ? st.clientHeight / 2 : st.clientHeight * .22) - (n._y + R) * S.view.k;
  $("#world").style.transition = "transform .6s cubic-bezier(.2,.8,.2,1)"; applyView();
  setTimeout(() => { $("#world").style.transition = ""; }, 650);
}
const stage = $("#stage");
stage.addEventListener("pointerdown", e => {
  pan.pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); pan.moved = false; pan.last = { x: e.clientX, y: e.clientY }; pan.on = true;
  pan.down = e.target.closest(".pn")?.dataset.id || null;
  if (pan.pts.size === 2) { const [a, b] = [...pan.pts.values()]; pan.pinch = Math.hypot(a.x - b.x, a.y - b.y); }
});
stage.addEventListener("pointermove", e => {
  if (!pan.pts.has(e.pointerId)) return;
  pan.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pan.pts.size === 2 && pan.pinch) {
    const [a, b] = [...pan.pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
    zoom(d / pan.pinch, (a.x + b.x) / 2, (a.y + b.y) / 2); pan.pinch = d; pan.moved = true; return;
  }
  const dx = e.clientX - pan.last.x, dy = e.clientY - pan.last.y;
  if (!pan.moved && Math.abs(dx) + Math.abs(dy) > 5) { pan.moved = true; stage.classList.add("drag"); try { stage.setPointerCapture(e.pointerId); } catch {} }
  if (pan.moved) { S.view.x += dx; S.view.y += dy; pan.last = { x: e.clientX, y: e.clientY }; applyView(); }
});
const panEnd = e => { pan.pts.delete(e.pointerId); if (pan.pts.size < 2) pan.pinch = 0; if (!pan.pts.size) { pan.on = false; stage.classList.remove("drag"); setTimeout(() => { pan.moved = false; }, 0); } };
stage.addEventListener("pointerup", panEnd); stage.addEventListener("pointercancel", panEnd);
stage.addEventListener("wheel", e => { e.preventDefault(); zoom(Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0015)), e.clientX, e.clientY); }, { passive: false });

/* =========================================================
   Data
   ========================================================= */
async function loadAll() {
  const [pe, pr, no, rq] = await Promise.all([
    sb.from("people").select("*"),
    sb.from("profiles").select("*").order("created_at"),
    sb.from("notifications").select("*").order("created_at", { ascending: false }).limit(60),
    sb.from("requests").select("*").order("created_at", { ascending: false }).limit(120),
  ]);
  const err = pe.error || pr.error || no.error || rq.error; if (err) throw err;
  S.people = pe.data; S.profiles = pr.data; S.notifs = no.data; S.requests = rq.data;
  S.me = S.profiles.find(p => p.id === S.user.id) || S.me;
  S.by = new Map(S.people.map(p => [p.id, p]));
  await signPhotos();
  render(); refreshTop(); refreshDrawer(); birthdayAlerts();
}
async function signPhotos() {
  const want = [...S.people.map(p => p.photo_path), ...S.requests.filter(r => r.status === "pending").map(r => r.photo_path)].filter(p => p && !S.urls.has(p));
  if (!want.length) return;
  const { data } = await sb.storage.from("photos").createSignedUrls([...new Set(want)], 60 * 60 * 12);
  for (const d of data || []) if (d.signedUrl) S.urls.set(d.path, d.signedUrl);
}
let reloadT;
const reloadSoon = () => { clearTimeout(reloadT); reloadT = setTimeout(() => loadAll().catch(showErr), 400); };
function subscribe() {
  if (S.channel) sb.removeChannel(S.channel);
  S.channel = sb.channel("family").on("postgres_changes", { event: "*", schema: "public" }, async payload => {
    if (payload.table === "profiles" && payload.new?.id === S.user?.id && S.me?.status !== "approved") return recheck();
    reloadSoon();
  }).subscribe();
}

async function submitRequest(kind, person_id, payload = {}, photo_path = null) {
  const { data, error } = await sb.from("requests").insert({ user_id: S.user.id, kind, person_id, payload, photo_path }).select("id").single();
  if (error) throw error;
  if (isAdmin()) {
    const r = await sb.rpc("approve_request", { rid: data.id }); if (r.error) throw r.error;
    toast(t("saved"));
  } else toast(t("sentForApproval"));
  await loadAll();
  return data.id;
}
async function shrinkImage(file) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 900 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas"); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise(res => c.toBlob(res, "image/jpeg", .86));
}
async function uploadPhoto(file) {
  const blob = await shrinkImage(file);
  const path = `${S.user.id}/${Date.now()}.jpg`;
  const { error } = await sb.storage.from("photos").upload(path, blob, { contentType: "image/jpeg" });
  if (error) throw error;
  return path;
}

/* =========================================================
   Screens & top bar
   ========================================================= */
function screen(name) {
  $("#auth").hidden = name !== "auth"; $("#wait").hidden = name !== "wait";
  const app = name === "app";
  $("#top").hidden = $("#zoom").hidden = $("#fab").hidden = !app;
  $("#stage").style.visibility = app ? "visible" : "hidden";
  if (!app) { $("#empty").hidden = true; closeDrawer(); }
  $("#loading").classList.add("done");
}
function showWait() {
  const rej = S.me?.status === "rejected";
  $("#waitTitle").textContent = rej ? t("app") : t("pendingTitle");
  $("#waitText").textContent = rej ? t("rejectedText") : t("pendingText");
}
function refreshTop() {
  const seen = store.get("seen", 0);
  const unread = S.notifs.filter(n => Date.parse(n.created_at) > seen).length + (store.get("bdaySeen", "") === todayKey() ? 0 : todaysBirthdays().length);
  setBadge("#nBadge", unread);
  $("#adminBtn").hidden = !isAdmin();
  if (isAdmin()) setBadge("#aBadge", S.requests.filter(r => r.status === "pending").length + S.profiles.filter(p => p.status === "pending").length);
  const mine = S.by.get(S.me?.person_id), u = photo(mine);
  $("#meBtn").innerHTML = u ? `<img src="${esc(u)}" alt="">` : initials(S.me?.full_name || S.user?.email);
}
function setBadge(sel, n) { const b = $(sel); b.hidden = !n; b.textContent = n > 9 ? "9+" : n; }
const todayKey = () => { const n = tzNow(); return `${n.y}-${n.m}-${n.d}`; };
const todaysBirthdays = () => S.people.filter(p => nextBirthday(p)?.days === 0);

/* =========================================================
   Drawer views
   ========================================================= */
function openDrawer(view) { S.drawer = view; $("#drawer").hidden = false; refreshDrawer(); }
function closeDrawer() { S.drawer = null; $("#drawer").hidden = true; if (S.sel) { S.sel = null; render(); } }
function refreshDrawer() {
  if (!S.drawer || $("#drawer").hidden) return;
  const v = S.drawer, body = $("#drawerBody");
  if (v.type === "person") { const p = S.by.get(v.id); if (!p) return closeDrawer(); body.innerHTML = personView(p); }
  else if (v.type === "notifs") body.innerHTML = notifView();
  else if (v.type === "members") body.innerHTML = membersView();
  else if (v.type === "admin") body.innerHTML = adminView();
  else if (v.type === "settings") body.innerHTML = settingsView();
  else if (v.type === "help") body.innerHTML = helpView();
}
const chip = p => p ? `<button class="chip" data-act="open" data-id="${esc(p.id)}">${avatar(p)}${esc(p.full_name)}</button>` : "";
function personView(p) {
  const s = spouseOf(p), par = S.by.get(p.parent_id), par2 = par && spouseOf(par), kids = childrenOf(p), age = ageOf(p), nb = nextBirthday(p);
  const acc = S.profiles.find(a => a.person_id === p.id && a.status === "approved");
  const u = photo(p);
  const facts = [
    [t("gender"), p.gender === "f" ? t("female") : t("male")],
    p.birth_date && [t("born"), esc(fmtDate(p.birth_date)) + (age != null ? ` <span class="pill">${p.death_date ? t("lived", { n: age }) : t("age", { n: age })}</span>` : "")],
    p.death_date && [t("died"), esc(fmtDate(p.death_date))],
    p.place && [t("place"), esc(p.place)],
    [t("generation"), genOf(p)],
    (par || par2) && [t("parents"), `<div class="chips">${chip(par)}${chip(par2)}</div>`],
    s && [t("spouse"), `<div class="chips">${chip(s)}</div>`],
    kids.length && [t("children"), `<div class="chips">${kids.map(chip).join("")}</div>`],
    acc && [t("account"), `${esc(acc.full_name)}${acc.id === S.user.id ? ` <span class="pill">${t("you")}</span>` : ""}`],
  ].filter(Boolean);
  const canLinkMe = !S.me.person_id && !acc && !S.requests.some(r => r.kind === "link_me" && r.status === "pending" && r.user_id === S.user.id);
  return `<div class="person">
    <div class="hero"><div class="big">${u ? `<img src="${esc(u)}" alt="">` : initials(p.full_name)}</div></div>
    <h2 class="dh">${esc(p.full_name)}</h2>
    <p class="sub">${esc(years(p))}${nb && nb.days <= 30 ? ` · <span class="pill gold">🎂 ${nb.days === 0 ? t("today") : nb.days === 1 ? t("tomorrow") : t("inDays", { n: nb.days })}</span>` : ""}</p>
    <dl class="facts">${facts.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl>
    ${p.bio ? `<div class="bio">${esc(p.bio)}</div>` : ""}
    <div class="acts">
      <button class="btn sm" data-act="edit" data-id="${esc(p.id)}">${t("edit")}</button>
      <label class="btn sm">${t("changePhoto")}<input type="file" accept="image/*" hidden data-photo="${esc(p.id)}"></label>
      <button class="btn sm" data-act="addChild" data-id="${esc(p.id)}">${t("addChild")}</button>
      ${s ? "" : `<button class="btn sm" data-act="addSpouse" data-id="${esc(p.id)}">${t("addSpouse")}</button>`}
      ${canLinkMe ? `<button class="btn sm" data-act="linkMe" data-id="${esc(p.id)}">${t("thisIsMe")}</button>` : ""}
      ${childrenOf(unitOwner(p)).length ? `<button class="btn sm" data-act="fold" data-id="${esc(unitOwner(p).id)}">${S.collapsed.has(unitOwner(p).id) ? t("unfold", { n: descendants(unitOwner(p).id).size - 1 }) : t("fold")}</button>` : ""}
      <button class="btn sm warn" data-act="del" data-id="${esc(p.id)}">${t("del")}</button>
    </div></div>`;
}
function ago(iso) {
  const m = Math.floor((Date.now() - Date.parse(iso)) / 60000);
  if (m < 1) return t("justNow"); if (m < 60) return t("minAgo", { n: m });
  if (m < 1440) return t("hAgo", { n: Math.floor(m / 60) }); return t("dAgo", { n: Math.floor(m / 1440) });
}
function notifView() {
  const seen = store.get("seenShown", 0);
  const bd = S.people.map(p => [p, nextBirthday(p)]).filter(([, b]) => b && b.days <= 30).sort((a, b) => a[1].days - b[1].days);
  const alertsOn = "Notification" in window && Notification.permission === "granted";
  return `<h2 class="dh">${t("notifications")}</h2>
  <h3 class="sec">🎂 ${t("birthdays")}</h3>
  <div class="list">${bd.map(([p, b]) => `<button class="item ${b.days === 0 ? "today" : ""}" data-act="open" data-id="${esc(p.id)}">${avatar(p)}<span class="t"><b>${esc(p.full_name)}</b><small>${esc(fmtDay(b.m, b.d))} · ${t("turns", { n: b.turns })}</small></span><span class="pill ${b.days === 0 ? "gold" : ""}">${b.days === 0 ? t("today") : b.days === 1 ? t("tomorrow") : t("inDays", { n: b.days })}</span></button>`).join("") || `<p class="empty">${t("nothingYet")}</p>`}</div>
  ${"Notification" in window ? `<div class="row" style="margin-top:10px">${alertsOn ? `<span class="pill">🔔 ${t("alertsOn")}</span>` : `<button class="btn sm" data-act="alerts">🔔 ${t("enableAlerts")}</button>`}</div>` : ""}
  <h3 class="sec">${t("events")}</h3>
  <div class="list">${S.notifs.map(n => {
    const p = S.by.get(n.person_id), name = n.data?.name || p?.full_name || "";
    return `<button class="item ${Date.parse(n.created_at) > seen ? "new" : ""}" ${p ? `data-act="open" data-id="${esc(p.id)}"` : ""}>${p ? avatar(p) : `<span class="av">✦</span>`}
      <span class="t"><b style="white-space:normal">${esc(t("n_" + n.kind, { name }))}</b><small>${ago(n.created_at)}${n.data?.note ? " · " + esc(n.data.note) : ""}</small></span></button>`;
  }).join("") || `<p class="empty">${t("nothingYet")}</p>`}</div>
  ${myRequestsBlock()}`;
}
function myRequestsBlock() {
  const mine = S.requests.filter(r => r.user_id === S.user.id).slice(0, 12);
  if (!mine.length || isAdmin()) return "";
  return `<h3 class="sec">${t("myRequests")}</h3><div class="list">${mine.map(r => `<div class="item"><span class="t"><b>${t("k_" + r.kind)}: ${esc(r.payload?.full_name || S.by.get(r.person_id)?.full_name || "")}</b><small>${ago(r.created_at)}${r.review_note ? " · " + esc(r.review_note) : ""}</small></span><span class="pill ${r.status === "approved" ? "" : r.status === "pending" ? "gold" : ""}">${t("st_" + r.status)}</span></div>`).join("")}</div>`;
}
function membersView() {
  const list = S.profiles.filter(p => p.status === "approved");
  return `<h2 class="dh">${t("members")}</h2><p class="sub">${list.length}</p><div class="list">${list.map(a => {
    const p = S.by.get(a.person_id);
    return `<button class="item" ${p ? `data-act="open" data-id="${esc(p.id)}"` : ""}>${p ? avatar(p) : `<span class="av">${initials(a.full_name)}</span>`}
      <span class="t"><b>${esc(a.full_name || a.email)}${a.id === S.user.id ? ` <span class="pill">${t("you")}</span>` : ""}</b><small>${p ? esc(p.full_name) + (years(p) ? " · " + esc(years(p)) : "") : t("notLinked")}</small></span>
      ${a.role === "admin" ? `<span class="pill gold">${t("roleAdmin")}</span>` : ""}</button>`;
  }).join("")}</div>`;
}
function reqDetails(r) {
  const p = S.by.get(r.person_id), pl = r.payload || {}, nm = id => esc(S.by.get(id)?.full_name || "—");
  if (r.kind === "add_person") {
    const rows = [[t("fullname"), esc(pl.full_name)], [t("gender"), pl.gender === "f" ? t("female") : t("male")],
      pl.birth_date && [t("born"), esc(fmtDate(pl.birth_date))], pl.death_date && [t("died"), esc(fmtDate(pl.death_date))],
      pl.place && [t("place"), esc(pl.place)], pl.parent_id && [t("parent"), nm(pl.parent_id)], pl.spouse_id && [t("spouse"), nm(pl.spouse_id)],
      pl.bio && [t("bio"), esc(pl.bio)], pl.is_me && [t("account"), t("isMe")]].filter(Boolean);
    return `${r.photo_path && S.urls.get(r.photo_path) ? `<img class="ph" src="${esc(S.urls.get(r.photo_path))}" alt="">` : ""}<dl class="diff">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl>`;
  }
  if (r.kind === "edit_person") {
    const lab = { full_name: t("fullname"), gender: t("gender"), birth_date: t("born"), death_date: t("died"), place: t("place"), bio: t("bio"), parent_id: t("parent"), spouse_id: t("spouse") };
    const show = (k, v) => k.endsWith("_id") ? nm(v) : k === "gender" ? (v === "f" ? t("female") : t("male")) : k.endsWith("_date") ? esc(fmtDate(v)) : esc(v);
    return `<p><b>${esc(p?.full_name || "")}</b></p><dl class="diff">${Object.entries(pl).map(([k, v]) => `<dt>${lab[k] || esc(k)}</dt><dd><del>${p ? show(k, k === "spouse_id" ? spouseOf(p)?.id : p[k]) || "—" : ""}</del> → <ins>${show(k, v) || "—"}</ins></dd>`).join("")}</dl>`;
  }
  if (r.kind === "photo") return `<div class="row">${p ? avatar(p) : ""}<b>${esc(p?.full_name || "")}</b></div>${S.urls.get(r.photo_path) ? `<img class="ph" src="${esc(S.urls.get(r.photo_path))}" alt="">` : ""}`;
  if (r.kind === "link_me") return `<p>${esc(S.profiles.find(a => a.id === r.user_id)?.full_name || "")} → <b>${esc(p?.full_name || "")}</b></p>`;
  return `<p><b>${esc(p?.full_name || "")}</b></p>`;
}
function adminView() {
  const reqs = S.requests.filter(r => r.status === "pending");
  const pend = S.profiles.filter(p => p.status === "pending"), ok = S.profiles.filter(p => p.status === "approved");
  const tabs = `<div class="seg" style="margin:6px 0 16px"><button class="${S.adminTab === "requests" ? "on" : ""}" data-act="tab" data-v="requests">${t("requests")} (${reqs.length})</button><button class="${S.adminTab === "accounts" ? "on" : ""}" data-act="tab" data-v="accounts">${t("accounts")} (${pend.length})</button></div>`;
  if (S.adminTab === "requests") {
    return `<h2 class="dh">${t("admin")}</h2>${tabs}<div class="list">${reqs.map(r => {
      const who = S.profiles.find(a => a.id === r.user_id);
      return `<div class="req"><div class="h"><span class="pill gold">${t("k_" + r.kind)}</span><span>${t("by", { name: esc(who?.full_name || who?.email || "?") })}</span><small>${ago(r.created_at)}</small></div>
        ${reqDetails(r)}
        <label class="f"><span>${t("reasonOpt")}</span><input data-note="${esc(r.id)}"></label>
        <div class="row"><button class="btn pri sm" data-act="approve" data-id="${esc(r.id)}">✓ ${t("approve")}</button><button class="btn sm warn" data-act="reject" data-id="${esc(r.id)}">✕ ${t("reject")}</button></div></div>`;
    }).join("") || `<p class="empty">${t("noPending")}</p>`}</div>`;
  }
  const personOpts = sel => `<option value="">${t("notLinked")}</option>` + [...S.people].sort((a, b) => a.full_name.localeCompare(b.full_name)).map(p => `<option value="${esc(p.id)}" ${p.id === sel ? "selected" : ""}>${esc(p.full_name)} ${esc(years(p))}</option>`).join("");
  return `<h2 class="dh">${t("admin")}</h2>${tabs}
    <h3 class="sec">${t("waitingAccounts")}</h3><div class="list">${pend.map(a => `<div class="acc"><div class="row"><span class="av">${initials(a.full_name)}</span><span class="t"><b>${esc(a.full_name)}</b><br><small style="color:var(--mute)">${esc(a.email)} · ${ago(a.created_at)}</small></span></div>
      <div class="row"><button class="btn pri sm" data-act="accOk" data-id="${esc(a.id)}">✓ ${t("approve")}</button><button class="btn sm warn" data-act="accNo" data-id="${esc(a.id)}">✕ ${t("reject")}</button></div></div>`).join("") || `<p class="empty">${t("noAccounts")}</p>`}</div>
    <h3 class="sec">${t("familyAccounts")}</h3><div class="list">${ok.map(a => `<div class="acc"><div class="row"><span class="av">${initials(a.full_name)}</span><span class="t"><b>${esc(a.full_name)}</b>${a.id === S.user.id ? ` <span class="pill">${t("you")}</span>` : ""}<br><small style="color:var(--mute)">${esc(a.email)}</small></span></div>
      <div class="grid2"><label class="f"><span>${t("role")}</span><select data-role="${esc(a.id)}" ${a.id === S.user.id ? "disabled" : ""}><option value="member" ${a.role === "member" ? "selected" : ""}>${t("roleMember")}</option><option value="admin" ${a.role === "admin" ? "selected" : ""}>${t("roleAdmin")}</option></select></label>
      <label class="f"><span>${t("linkedTo")}</span><select data-link="${esc(a.id)}">${personOpts(a.person_id)}</select></label></div></div>`).join("")}</div>`;
}
function settingsView() {
  const theme = store.get("theme", "auto"), mine = S.by.get(S.me?.person_id);
  const seg = (act, cur, opts) => `<div class="seg">${opts.map(([v, l]) => `<button data-act="${act}" data-v="${v}" class="${String(cur) === String(v) ? "on" : ""}">${l}</button>`).join("")}</div>`;
  const sIcon = { winter: "❄️", spring: "🌸", summer: "☀️", fall: "🍂" }[S.season];
  return `<h2 class="dh">${t("settings")}</h2><p class="sub">${esc(S.user.email)}</p>
  <h3 class="sec">${t("profile")}</h3>
  <label class="f"><span>${t("myName")}</span><div class="row"><input id="myName" value="${esc(S.me?.full_name)}" style="flex:1"><button class="btn sm" data-act="saveName">${t("save")}</button></div></label>
  <div class="set" style="margin-top:12px"><span>${t("meInTree")}</span><div>${mine ? chip(mine) : `<span class="empty">${t("notLinked")}</span>`}</div></div>
  <h3 class="sec">${t("appearance")}</h3>
  <div class="set"><span>${t("language")}</span>${seg("lang", getLang(), LANGS)}</div>
  <div class="set"><span>${t("theme")}</span>${seg("theme", theme, [["auto", "🌗 " + t("auto")], ["day", "☀️ " + t("day")], ["night", "🌙 " + t("night")]])}</div>
  <div class="set"><span>${t("season")}</span><p style="margin:0">${sIcon} <b>${t(S.season)}</b> — ${t("seasonAuto")}</p></div>
  <div class="set"><span>${t("textSize")}</span>${seg("text", store.get("text", "1"), [["1", t("tsNormal")], ["2", t("tsLarge")], ["3", t("tsXL")]])}</div>
  <div class="set"><span>${t("clanColors")}</span>${seg("clans", store.get("clans", true), [[true, t("on")], [false, t("off")]])}</div>
  <div class="set"><span>${t("animations")}</span>${seg("motion", store.get("motion", true), [[true, t("on")], [false, t("off")]])}</div>
  ${S.collapsed.size ? `<button class="btn sm" data-act="expandAll" style="margin-top:8px">${t("expandAll")}</button>` : ""}
  <div class="acts" style="justify-content:flex-start;margin-top:24px"><button class="btn" data-act="help">❔ ${t("helpBtn")}</button><button class="btn warn" data-act="signout">${t("signout")}</button></div>`;
}
const SHORTCUTS = [["/ · Ctrl K", "hk_search"], ["N", "hk_add"], ["E", "hk_edit"], ["P", "hk_photo"], ["C", "hk_child"], ["S", "hk_spouse"], ["Del", "hk_delete"],
  ["↑ ↓ ← →", "hk_arrows"], ["Enter", "hk_open"], ["X", "hk_fold"], ["M", "hk_me"], ["Home", "hk_home"], ["+ −", "hk_zoom"], ["0 · F", "hk_fit"],
  ["B", "hk_notifs"], ["G", "hk_members"], ["A", "hk_admin"], [",", "hk_settings"], ["T", "hk_theme"], ["L", "hk_lang"], ["? · H", "hk_help"], ["Esc", "hk_close"]];
function helpView() {
  const secs = ["tree", "move", "person", "add", "approve", "notif", "look"];
  return `<h2 class="dh">${t("help")}</h2><p class="sub">${t("helpIntro")}</p>
  ${secs.map(s => `<div class="helpsec"><h3 class="sec">${t("h_" + s + "_t")}</h3><p>${esc(t("h_" + s))}</p></div>`).join("")}
  <h3 class="sec">${t("h_keys_t")}</h3>
  <div class="keys">${SHORTCUTS.map(([k, l]) => `<span>${k.split(" ").map(x => x === "·" ? " " : `<kbd>${esc(x)}</kbd>`).join("")}</span><span>${t(l)}</span>`).join("")}</div>`;
}

/* =========================================================
   Person form (add / edit)
   ========================================================= */
function personForm(mode, id) {
  const p = mode === "edit" ? S.by.get(id) : null;
  const preset = { parent_id: mode === "child" ? id : p?.parent_id || "", spouse_id: mode === "spouse" ? id : spouseOf(p)?.id || "" };
  const block = p ? descendants(p.id) : new Set();
  const sorted = [...S.people].sort((a, b) => a.full_name.localeCompare(b.full_name));
  const opts = (sel, none, skip) => `<option value="">${none}</option>` + sorted.filter(x => !skip.has(x.id)).map(x => `<option value="${esc(x.id)}" ${x.id === sel ? "selected" : ""}>${esc(x.full_name)} ${esc(years(x))}</option>`).join("");
  const title = mode === "edit" ? t("editTitle", { name: p.full_name }) : mode === "child" ? t("childOf", { name: S.by.get(id).full_name }) : mode === "spouse" ? t("spouseOf", { name: S.by.get(id).full_name }) : t("newPersonTitle");
  const gender = p?.gender || (mode === "spouse" ? (S.by.get(id).gender === "m" ? "f" : "m") : "m");
  $("#modalBody").innerHTML = `<h2>${esc(title)}</h2>
    <form id="pform" class="grid2" novalidate>
      <label class="f" style="grid-column:1/-1"><span>${t("fullname")}</span><input name="full_name" value="${esc(p?.full_name)}" required></label>
      <label class="f"><span>${t("gender")}</span><select name="gender"><option value="m" ${gender === "m" ? "selected" : ""}>${t("male")}</option><option value="f" ${gender === "f" ? "selected" : ""}>${t("female")}</option></select></label>
      <label class="f"><span>${t("place")}</span><input name="place" value="${esc(p?.place)}"></label>
      <label class="f"><span>${t("born")}</span><input type="date" name="birth_date" value="${esc(p?.birth_date)}"></label>
      <label class="f"><span>${t("died")}</span><input type="date" name="death_date" value="${esc(p?.death_date)}"></label>
      <label class="f" style="grid-column:1/-1"><span>${t("parent")}</span><select name="parent_id" ${mode === "spouse" ? "disabled" : ""}>${opts(preset.parent_id, t("noParent"), block)}</select></label>
      <label class="f" style="grid-column:1/-1"><span>${t("spouse")}</span><select name="spouse_id" ${mode === "spouse" ? "disabled" : ""}>${opts(preset.spouse_id, t("noSpouse"), new Set(p ? [p.id] : []))}</select></label>
      <label class="f" style="grid-column:1/-1"><span>${t("bio")}</span><textarea name="bio">${esc(p?.bio)}</textarea></label>
      ${p ? "" : `<div class="pick" style="grid-column:1/-1"><span class="av" id="pickPrev">📷</span><label class="f" style="flex:1"><span>${t("photo")}</span><input type="file" name="photo" accept="image/*"><small style="font-weight:400">${t("photoHint")}</small></label></div>`}
      ${!p && !S.me.person_id ? `<label class="chk" style="grid-column:1/-1"><input type="checkbox" name="is_me"> ${t("isMe")}</label>` : ""}
      <p class="msg" id="pmsg" style="grid-column:1/-1;margin:0"></p>
      <div class="row" style="grid-column:1/-1;justify-content:flex-end"><button type="button" class="btn" data-act="closeModal">${t("cancel")}</button><button class="btn pri" id="psave">${t("save")}</button></div>
    </form>`;
  const f = $("#pform");
  f.photo?.addEventListener("change", () => { const fl = f.photo.files[0]; if (fl) $("#pickPrev").innerHTML = `<img src="${URL.createObjectURL(fl)}" alt="">`; });
  f.addEventListener("submit", async e => {
    e.preventDefault();
    const v = k => (f.elements[k]?.value || "").trim();
    if (!v("full_name")) { $("#pmsg").textContent = t("nameRequired"); f.full_name.focus(); return; }
    const data = { full_name: v("full_name"), gender: v("gender"), place: v("place"), birth_date: v("birth_date"), death_date: v("death_date"), bio: v("bio"),
      parent_id: mode === "spouse" ? "" : v("parent_id"), spouse_id: mode === "spouse" ? id : v("spouse_id") };
    const btn = $("#psave"); btn.disabled = true;
    try {
      if (p) {
        const changed = {};
        for (const [k, val] of Object.entries(data)) {
          const old = k === "spouse_id" ? spouseOf(p)?.id || "" : p[k] ?? "";
          if (String(old) !== String(val)) changed[k] = val;
        }
        if (Object.keys(changed).length) await submitRequest("edit_person", p.id, changed);
      } else {
        if (f.is_me?.checked) data.is_me = true;
        const file = f.photo?.files[0];
        const path = file ? await uploadPhoto(file) : null;
        await submitRequest("add_person", null, data, path);
      }
      $("#modal").close();
    } catch (err) { $("#pmsg").textContent = t("error", { msg: err.message || err }); }
    btn.disabled = false;
  });
  $("#modal").showModal();
}
function confirmDelete(id) {
  const p = S.by.get(id);
  $("#modalBody").innerHTML = `<h2>${t("del")}</h2><p>${esc(t("confirmDelete", { name: p.full_name }))}</p>
    <div class="row" style="justify-content:flex-end"><button class="btn" data-act="closeModal">${t("cancel")}</button><button class="btn pri" style="background:var(--danger);color:#fff" data-act="delYes" data-id="${esc(id)}">${t("yesDelete")}</button></div>`;
  $("#modal").showModal();
}

/* =========================================================
   Notifications on this device (birthdays)
   ========================================================= */
function birthdayAlerts() {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  const key = todayKey(); if (store.get("bdayAlerted", "") === key) return;
  const list = todaysBirthdays(); if (!list.length) return;
  store.set("bdayAlerted", key);
  for (const p of list) try { new Notification(t("app"), { body: t("bdayAlert", { name: p.full_name }), icon: photo(p) || undefined }); } catch {}
}

/* =========================================================
   Toast & errors
   ========================================================= */
let toastT;
function toast(msg, err) { const el = $("#toast"); el.textContent = msg; el.className = err ? "err" : ""; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; }, 3800); }
const showErr = e => { console.error(e); toast(t("error", { msg: e?.message || e }), true); };

/* =========================================================
   Events
   ========================================================= */
const ACT = {
  lang: el => { store.set("lang", el.dataset.v); applyLang(); },
  theme: el => { store.set("theme", el.dataset.v); updateMode(); refreshDrawer(); },
  text: el => { store.set("text", el.dataset.v); applyPrefs(); refreshDrawer(); setTimeout(fit, 50); },
  clans: el => { store.set("clans", el.dataset.v === "true"); render(); refreshDrawer(); },
  motion: el => { store.set("motion", el.dataset.v === "true"); applyPrefs(); refreshDrawer(); },
  help: () => openDrawer({ type: "help" }),
  fold: el => toggleFold(el.dataset.id),
  expandAll: () => { S.collapsed.clear(); store.set("collapsed", []); render(); fit(); refreshDrawer(); },
  members: () => openDrawer({ type: "members" }),
  notifs: () => { store.set("seenShown", store.get("seen", 0)); store.set("seen", Date.now()); store.set("bdaySeen", todayKey()); openDrawer({ type: "notifs" }); refreshTop(); },
  admin: () => openDrawer({ type: "admin" }),
  settings: () => openDrawer({ type: "settings" }),
  closeDrawer: () => closeDrawer(),
  closeModal: () => $("#modal").close(),
  zin: () => zoom(1.25), zout: () => zoom(1 / 1.25), fit: () => fit(),
  add: () => personForm("new"),
  open: el => selectPerson(el.dataset.id, true),
  edit: el => personForm("edit", el.dataset.id),
  addChild: el => personForm("child", el.dataset.id),
  addSpouse: el => personForm("spouse", el.dataset.id),
  linkMe: el => submitRequest("link_me", el.dataset.id).catch(showErr),
  del: el => confirmDelete(el.dataset.id),
  delYes: async el => { $("#modal").close(); try { await submitRequest("delete_person", el.dataset.id); if (S.sel === el.dataset.id) closeDrawer(); } catch (e) { showErr(e); } },
  tab: el => { S.adminTab = el.dataset.v; refreshDrawer(); },
  approve: async el => { el.disabled = true; const r = await sb.rpc("approve_request", { rid: el.dataset.id }); if (r.error) { showErr(r.error); el.disabled = false; return; } toast(t("saved")); loadAll().catch(showErr); },
  reject: async el => {
    el.disabled = true; const req = S.requests.find(r => r.id === el.dataset.id);
    const note = $(`[data-note="${CSS.escape(el.dataset.id)}"]`)?.value.trim() || null;
    const r = await sb.rpc("reject_request", { rid: el.dataset.id, note }); if (r.error) { showErr(r.error); el.disabled = false; return; }
    if (req?.photo_path) await sb.storage.from("photos").remove([req.photo_path]);
    loadAll().catch(showErr);
  },
  accOk: async el => {
    const a = S.profiles.find(x => x.id === el.dataset.id);
    const r = await sb.from("profiles").update({ status: "approved" }).eq("id", a.id); if (r.error) return showErr(r.error);
    await sb.from("notifications").insert({ kind: "joined", data: { name: a.full_name } });
    loadAll().catch(showErr);
  },
  accNo: async el => { const r = await sb.from("profiles").update({ status: "rejected" }).eq("id", el.dataset.id); if (r.error) return showErr(r.error); loadAll().catch(showErr); },
  saveName: async () => { const n = $("#myName").value.trim(); if (!n) return; const r = await sb.from("profiles").update({ full_name: n }).eq("id", S.user.id); if (r.error) return showErr(r.error); toast(t("saved")); loadAll().catch(showErr); },
  alerts: async () => { try { await Notification.requestPermission(); } catch {} refreshDrawer(); birthdayAlerts(); },
  recheck: () => recheck(),
  signout: async () => { await sb.auth.signOut(); },
};
document.addEventListener("click", e => {
  const el = e.target.closest("[data-act]");
  if (el && ACT[el.dataset.act]) { if (pan.moved && el.closest("#stage")) return; e.preventDefault(); ACT[el.dataset.act](el); return; }
  // use the person under the finger at press time (the tree may tilt slightly between press and release)
  const id = e.target.closest(".pn")?.dataset.id || (e.target.closest("#stage") ? pan.down : null);
  pan.down = null;
  if (id && !pan.moved) selectPerson(id, false);
});
document.addEventListener("change", async e => {
  const el = e.target;
  if (el.dataset.photo) {
    const file = el.files[0]; if (!file) return;
    try { const path = await uploadPhoto(file); await submitRequest("photo", el.dataset.photo, {}, path); } catch (err) { showErr(err); }
    el.value = "";
  } else if (el.dataset.role) {
    const r = await sb.from("profiles").update({ role: el.value }).eq("id", el.dataset.role); if (r.error) showErr(r.error); else toast(t("saved"));
  } else if (el.dataset.link) {
    const r = await sb.from("profiles").update({ person_id: el.value || null }).eq("id", el.dataset.link); if (r.error) showErr(r.error); else { toast(t("saved")); loadAll().catch(showErr); }
  }
});
function pickPhoto(id) {
  const inp = document.createElement("input"); inp.type = "file"; inp.accept = "image/*";
  inp.onchange = async () => { const f = inp.files[0]; if (!f) return; try { const path = await uploadPhoto(f); await submitRequest("photo", id, {}, path); } catch (e) { showErr(e); } };
  inp.click();
}
function nav(key) {
  const sel = S.sel && S.nodeSet.has(S.sel) ? S.by.get(S.sel) : null;
  if (!sel) {
    const d = 110, m = { ArrowUp: [0, d], ArrowDown: [0, -d], ArrowLeft: [d, 0], ArrowRight: [-d, 0] }[key];
    S.view.x += m[0]; S.view.y += m[1]; applyView(); return;
  }
  let to = null;
  if (key === "ArrowUp") { const o = unitOwner(sel); to = hasParent(o) ? S.by.get(o.parent_id) : null; }
  else if (key === "ArrowDown") { const o = unitOwner(sel); to = o._k?.[Math.floor((o._k.length - 1) / 2)] || null; }
  else {
    const row = S.nodes.filter(n => n._d === sel._d).sort((a, b) => a._x - b._x), i = row.indexOf(sel);
    to = row[i + (key === "ArrowLeft" ? -1 : 1)] || null;
  }
  if (to) selectPerson(to.id, true);
}
document.addEventListener("keydown", e => {
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName);
  if (e.key === "Escape") {
    if (document.activeElement === $("#q")) { $("#q").value = ""; $("#q").blur(); render(); return; }
    if (!$("#modal").open && !$("#drawer").hidden) closeDrawer();
    return;
  }
  if (S.me?.status !== "approved" || $("#top").hidden) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); $("#q").focus(); $("#q").select(); return; }
  if (typing || $("#modal").open || e.ctrlKey || e.metaKey || e.altKey) return;
  const sel = S.sel && S.by.get(S.sel);
  const cycle = (key, list) => { const cur = store.get(key, list[0]); return list[(list.indexOf(cur) + 1) % list.length]; };
  const keys = {
    "/": () => { $("#q").focus(); $("#q").select(); },
    n: () => personForm("new"),
    e: () => sel && personForm("edit", sel.id),
    p: () => sel && pickPhoto(sel.id),
    c: () => sel && personForm("child", sel.id),
    s: () => sel && !spouseOf(sel) && personForm("spouse", sel.id),
    Delete: () => sel && confirmDelete(sel.id), Backspace: () => sel && confirmDelete(sel.id),
    x: () => { if (!sel) return; const o = unitOwner(sel); if (childrenOf(o).length) toggleFold(o.id); },
    m: () => S.me?.person_id && selectPerson(S.me.person_id, true),
    Home: () => { const r = S.nodes.find(n => n._d === 0); if (r) selectPerson(r.id, true); },
    "+": () => zoom(1.25), "=": () => zoom(1.25), "-": () => zoom(.8), _: () => zoom(.8),
    "0": () => fit(), f: () => fit(),
    b: () => ACT.notifs(), g: () => ACT.members(), a: () => isAdmin() && ACT.admin(), ",": () => ACT.settings(),
    t: () => { const v = cycle("theme", ["auto", "day", "night"]); store.set("theme", v); updateMode(); refreshDrawer(); toast(`${t("theme")}: ${t(v)}`); },
    l: () => { const ls = LANGS.map(x => x[0]); store.set("lang", ls[(ls.indexOf(getLang()) + 1) % ls.length]); applyLang(); },
    "?": () => ACT.help(), h: () => ACT.help(),
    Enter: () => { if (sel && !e.target.closest?.("button")) openDrawer({ type: "person", id: sel.id }); },
    ArrowUp: () => nav("ArrowUp"), ArrowDown: () => nav("ArrowDown"), ArrowLeft: () => nav("ArrowLeft"), ArrowRight: () => nav("ArrowRight"),
  };
  const fn = keys[e.key.length === 1 ? e.key.toLowerCase() : e.key];
  if (fn) { e.preventDefault(); fn(); }
});

function selectPerson(id, go) {
  if (!S.by.has(id)) return;
  if (!S.nodeSet.has(id)) revealPerson(id);
  S.sel = id; render(); openDrawer({ type: "person", id });
  if (go || innerWidth <= 700) centerOn(id);
}
$("#q").addEventListener("input", () => {
  render();
  const q = $("#q").value.trim().toLowerCase(); if (!q) return;
  const m = S.people.find(p => [p.full_name, p.place, yearOf(p.birth_date)].join(" ").toLowerCase().includes(q));
  if (m && !S.nodeSet.has(m.id)) { revealPerson(m.id); render(); }
  if (m) centerOn(m.id);
});

/* ---------- Auth form ---------- */
let authMode = "in";
document.querySelectorAll(".tab").forEach(b => b.addEventListener("click", () => {
  authMode = b.dataset.mode;
  document.querySelectorAll(".tab").forEach(x => x.classList.toggle("on", x === b));
  $(".nameF").hidden = authMode !== "up"; $("#forgot").hidden = authMode === "up";
  $("#authGo").dataset.t = authMode === "up" ? "signup" : "signin"; $("#authGo").textContent = t($("#authGo").dataset.t);
  $("#authForm").elements.password.autocomplete = authMode === "up" ? "new-password" : "current-password";
  setMsg("");
}));
const setMsg = (m, ok) => { const el = $("#authMsg"); el.textContent = m; el.classList.toggle("ok", !!ok); };
$("#authForm").addEventListener("submit", async e => {
  e.preventDefault();
  const f = e.target, email = f.elements.email.value.trim(), password = f.elements.password.value, name = f.elements.name.value.trim();
  if (authMode === "up" && !name) return setMsg(t("nameRequired"));
  const btn = $("#authGo"); btn.disabled = true; setMsg("");
  try {
    if (authMode === "up") {
      const { data, error } = await sb.auth.signUp({ email, password, options: { data: { full_name: name }, emailRedirectTo: location.origin + location.pathname } });
      if (error) throw error;
      if (!data.session) setMsg(t("checkEmail"), true);
    } else {
      const { error } = await sb.auth.signInWithPassword({ email, password }); if (error) throw error;
    }
  } catch (err) { setMsg(err.message || String(err)); }
  btn.disabled = false;
});
$("#forgot").addEventListener("click", async () => {
  const email = $("#authForm").elements.email.value.trim(); if (!email) return setMsg(t("needEmail"));
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
  setMsg(error ? error.message : t("resetSent"), !error);
});
function askNewPassword() {
  $("#modalBody").innerHTML = `<h2>${t("newPassword")}</h2><form id="npf" class="grid2" style="grid-template-columns:1fr"><label class="f"><span>${t("newPassword")}</span><input type="password" name="pw" minlength="6" autocomplete="new-password" required></label><p class="msg" id="npm"></p><button class="btn pri">${t("save")}</button></form>`;
  $("#npf").addEventListener("submit", async e => { e.preventDefault(); const { error } = await sb.auth.updateUser({ password: e.target.pw.value }); if (error) $("#npm").textContent = error.message; else { $("#modal").close(); toast(t("saved")); } });
  $("#modal").showModal();
}

/* ---------- Session ---------- */
async function getProfile() {
  for (let i = 0; i < 4; i++) {
    const { data, error } = await sb.from("profiles").select("*").eq("id", S.user.id).maybeSingle();
    if (error) throw error; if (data) return data;
    await new Promise(r => setTimeout(r, 700));
  }
  return null;
}
async function recheck() {
  try { S.me = await getProfile(); } catch (e) { return showErr(e); }
  if (S.me?.status === "approved") { screen("app"); await loadAll(); }
  else { showWait(); screen("wait"); }
}
let sessionUid = undefined;
async function onSession(session) {
  const uid = session?.user?.id || null;
  if (uid === sessionUid) return; sessionUid = uid;
  if (!session) {
    S.user = S.me = null; S.people = []; S.introDone = false; $("#world").innerHTML = "";
    if (S.channel) { sb.removeChannel(S.channel); S.channel = null; }
    screen("auth"); return;
  }
  S.user = session.user;
  try {
    S.me = await getProfile();
    subscribe();
    if (S.me?.status === "approved") { screen("app"); await loadAll(); }
    else { showWait(); screen("wait"); }
  } catch (e) { screen("auth"); setMsg(e.message || String(e)); }
}

/* ---------- Boot ---------- */
async function boot() {
  applyLang(); applyPrefs(); updateMode(); setInterval(updateMode, 60000); initSky();
  addEventListener("resize", () => { if (!S.sel) fit(); });
  sb.auth.onAuthStateChange((event, session) => {
    setTimeout(() => {
      if (event === "PASSWORD_RECOVERY") askNewPassword();
      onSession(session).catch(showErr);
    }, 0);
  });
  const { data } = await sb.auth.getSession();
  await onSession(data.session);
  setInterval(() => { if (S.me?.status === "approved") { refreshTop(); birthdayAlerts(); } }, 5 * 60000);
}
boot().catch(e => { showErr(e); screen("auth"); });
