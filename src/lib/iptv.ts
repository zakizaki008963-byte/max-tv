// ---------------- MAX TV · core domain ----------------
import { Capacitor, CapacitorHttp } from "@capacitor/core";

export interface Channel {
  id: string;
  name: string;
  logo: string;
  group: string;
  url: string;
  subName?: string;
  num?: number;
}

export interface Profile {
  id: string;
  name: string;
  hue: number;
}

export interface Subscription {
  id: string;
  name: string;
  type: "xtream" | "m3u";
  server?: string;
  username?: string;
  password?: string;
  url?: string;
  channels: Channel[];
  addedAt: number;
  active: boolean;
}

export function hash(str: string) {
  let h = 5381;
  for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

// ---------------- M3U parser ----------------
export function parseM3U(text: string, subName = ""): Channel[] {
  const lines = text.split(/\r?\n/);
  const out: Channel[] = [];
  let name = "", logo = "", group = "";
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("#EXTINF")) {
      logo = /tvg-logo="([^"]*)"/i.exec(line)?.[1] ?? "";
      group = /group-title="([^"]*)"/i.exec(line)?.[1] ?? "عام";
      name = line.split(",").slice(1).join(",").trim() || "قناة بدون اسم";
    } else if (!line.startsWith("#")) {
      out.push({ id: "m" + hash(subName + "|" + line), num: out.length + 1, name: name || "قناة", logo, group: group || "عام", url: line, subName });
      name = ""; logo = ""; group = "";
    }
  }
  return out;
}

// ---------------- Xtream Codes ----------------
export function xtreamPlaylistUrl(server: string, user: string, pass: string) {
  const base = server.trim().replace(/\/+$/, "");
  return `${base}/get.php?username=${encodeURIComponent(user)}&password=${encodeURIComponent(pass)}&type=m3u_plus&output=m3u`;
}

export interface VodItem {
  id: string; name: string; cover: string; group: string; url: string;
  year: string; rating: string; subName: string;
}
export interface SeriesItem {
  id: string; name: string; cover: string; group: string; seriesId: string;
  plot: string; year: string; rating: string; subId: string; subName: string;
}
export interface Episode { id: string; title: string; url: string; num: number; season: number }

export interface EpgItem { title: string; desc: string; start: number; end: number }

export class XtreamError extends Error {}

/** HTTP GET that bypasses CORS inside the Android app (native), plain fetch in a browser. */
export async function httpGet(url: string, timeoutMs = 90000): Promise<string> {
  if (Capacitor.isNativePlatform()) {
    const r = await CapacitorHttp.get({
      url,
      responseType: "text",
      connectTimeout: 20000,
      readTimeout: timeoutMs,
      headers: { "User-Agent": "VLC/3.0.20 LibVLC/3.0.20", Accept: "*/*" },
    });
    if (r.status < 200 || r.status >= 300) throw new Error("HTTP " + r.status);
    return typeof r.data === "string" ? r.data : JSON.stringify(r.data);
  }
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error("HTTP " + res.status);
    return await res.text();
  } finally {
    clearTimeout(t);
  }
}

/** Accepts host:port, full URLs, or a pasted get.php / player_api.php link with username & password. */
export function normalizeXtream(server: string, user: string, pass: string) {
  let s = server.trim();
  const m = /^(https?:\/\/[^/?#]+)([^?#]*)\?(.*)$/i.exec(s);
  if (m) {
    const q = new URLSearchParams(m[3]);
    if (q.get("username")) {
      user = q.get("username") ?? user;
      pass = q.get("password") ?? pass;
    }
    s = m[1] + m[2];
  }
  if (!/^https?:\/\//i.test(s)) s = "http://" + s;
  s = s.replace(/\/+$/, "").replace(/\/(get\.php|player_api\.php|panel_api\.php|c)$/i, "").replace(/\/+$/, "");
  return { server: s, user: user.trim(), pass: pass.trim() };
}

/** Loads live channels from an Xtream Codes account (official player_api), with m3u fallback. */
export async function fetchXtreamChannels(server: string, user: string, pass: string, subName: string): Promise<Channel[]> {
  const base = `${server}/player_api.php?username=${encodeURIComponent(user)}&password=${encodeURIComponent(pass)}`;
  const getJson = async (extra = "") => JSON.parse(await httpGet(base + extra));

  let info: any = null;
  try { info = await getJson(); } catch { info = null; }

  if (info && info.user_info) {
    const ui = info.user_info;
    if (ui.auth === 0 || ui.auth === "0") throw new XtreamError("اسم المستخدم أو كلمة المرور غير صحيحة.");
    if (ui.status && String(ui.status).toLowerCase() !== "active") throw new XtreamError(`الاشتراك غير فعّال (الحالة: ${ui.status}).`);
    const fmts: string[] = Array.isArray(ui.allowed_output_formats) ? ui.allowed_output_formats : [];
    const ext = fmts.length === 0 || fmts.includes("ts") ? "ts" : "m3u8";

    let cats: any[] = [];
    try { cats = await getJson("&action=get_live_categories"); } catch { cats = []; }
    let streams: any[] = [];
    try { streams = await getJson("&action=get_live_streams"); } catch { streams = []; }
    if (Array.isArray(streams) && streams.length) {
      const catName = new Map<string, string>();
      if (Array.isArray(cats)) for (const c of cats) catName.set(String(c.category_id), String(c.category_name));
      const tag = hash(server + "|" + user);
      const u = encodeURIComponent(user), p = encodeURIComponent(pass);
      return streams.map((s: any, i: number) => ({
        id: `x${tag}:${s.stream_id}`,
        num: Number(s.num) || i + 1,
        name: String(s.name ?? "قناة").trim() || "قناة",
        logo: s.stream_icon ? String(s.stream_icon) : "",
        group: catName.get(String(s.category_id)) || "عام",
        url: `${server}/live/${u}/${p}/${s.stream_id}.${ext}`,
        subName,
      }));
    }
  }

  // fallback: classic get.php playlist
  let text = "";
  try { text = await httpGet(xtreamPlaylistUrl(server, user, pass)); } catch { throw new XtreamError("تعذّر الاتصال بالخادم. تحقّق من الرابط والمنفذ ومن الإنترنت."); }
  const ch = parseM3U(text, subName);
  if (!ch.length) throw new XtreamError("الخادم لم يُرجع قنوات. تحقّق من البيانات أو من أن الاشتراك فعّال.");
  return ch;
}

// ---------------- Xtream: movies & series ----------------
async function xtreamJson(sub: Subscription, action: string, extra = ""): Promise<any> {
  const q = `${sub.server}/player_api.php?username=${encodeURIComponent(sub.username ?? "")}&password=${encodeURIComponent(sub.password ?? "")}&action=${action}${extra}`;
  return JSON.parse(await httpGet(q));
}
const catMap = (cats: any): Map<string, string> => {
  const m = new Map<string, string>();
  if (Array.isArray(cats)) for (const c of cats) m.set(String(c.category_id), String(c.category_name));
  return m;
};
const clean = (v: unknown) => (v == null ? "" : String(v).trim());

export async function fetchXtreamVod(sub: Subscription): Promise<VodItem[]> {
  const [cats, list] = await Promise.all([xtreamJson(sub, "get_vod_categories").catch(() => []), xtreamJson(sub, "get_vod_streams")]);
  if (!Array.isArray(list)) return [];
  const cm = catMap(cats);
  const tag = hash((sub.server ?? "") + "|" + (sub.username ?? ""));
  const u = encodeURIComponent(sub.username ?? ""), p = encodeURIComponent(sub.password ?? "");
  return list.map((s: any) => ({
    id: `v${tag}:${s.stream_id}`,
    name: clean(s.name) || "فيلم",
    cover: clean(s.stream_icon),
    group: cm.get(clean(s.category_id)) || "عام",
    url: `${sub.server}/movie/${u}/${p}/${s.stream_id}.${clean(s.container_extension) || "mp4"}`,
    year: clean(s.year).slice(0, 4),
    rating: clean(s.rating_5based ? Number(s.rating_5based) * 2 : s.rating).slice(0, 4),
    subName: sub.name,
  }));
}

export async function fetchXtreamSeries(sub: Subscription): Promise<SeriesItem[]> {
  const [cats, list] = await Promise.all([xtreamJson(sub, "get_series_categories").catch(() => []), xtreamJson(sub, "get_series")]);
  if (!Array.isArray(list)) return [];
  const cm = catMap(cats);
  const tag = hash((sub.server ?? "") + "|" + (sub.username ?? ""));
  return list.map((s: any) => ({
    id: `s${tag}:${s.series_id}`,
    seriesId: clean(s.series_id),
    name: clean(s.name) || "مسلسل",
    cover: clean(s.cover),
    group: cm.get(clean(s.category_id)) || "عام",
    plot: clean(s.plot),
    year: clean(s.year ?? s.releaseDate).slice(0, 4),
    rating: clean(s.rating_5based ? Number(s.rating_5based) * 2 : s.rating).slice(0, 4),
    subId: sub.id,
    subName: sub.name,
  }));
}

export async function fetchSeriesEpisodes(sub: Subscription, seriesId: string): Promise<Episode[]> {
  const info = await xtreamJson(sub, "get_series_info", `&series_id=${encodeURIComponent(seriesId)}`);
  const raw = info?.episodes;
  const out: Episode[] = [];
  const u = encodeURIComponent(sub.username ?? ""), p = encodeURIComponent(sub.password ?? "");
  const push = (e: any, season: number) =>
    out.push({
      id: clean(e.id),
      title: clean(e.title) || `الحلقة ${clean(e.episode_num)}`,
      num: Number(e.episode_num) || out.length + 1,
      season: Number(e.season) || season,
      url: `${sub.server}/series/${u}/${p}/${e.id}.${clean(e.container_extension) || "mp4"}`,
    });
  if (Array.isArray(raw)) raw.forEach((g: any, i: number) => (Array.isArray(g) ? g.forEach((e: any) => push(e, i + 1)) : push(g, 1)));
  else if (raw && typeof raw === "object") for (const [k, v] of Object.entries(raw)) (v as any[]).forEach((e) => push(e, Number(k) || 1));
  return out.sort((a, b) => a.season - b.season || a.num - b.num);
}

export async function fetchShortEpg(sub: Subscription, streamId: string): Promise<EpgItem[]> {
  const j = await xtreamJson(sub, "get_short_epg", `&stream_id=${encodeURIComponent(streamId)}&limit=3`);
  const list = j?.epg_listings;
  if (!Array.isArray(list)) return [];
  const dec = (v: unknown) => {
    const t = clean(v);
    try { return new TextDecoder().decode(Uint8Array.from(atob(t), (c) => c.charCodeAt(0))); } catch { return t; }
  };
  return list.map((e: any) => ({
    title: dec(e.title), desc: dec(e.description),
    start: Number(e.start_timestamp) || 0, end: Number(e.stop_timestamp) || 0,
  }));
}

// ---------------- storage ----------------
const K = {
  profiles: "maxtv.profiles",
  active: "maxtv.activeProfile",
  subs: "maxtv.subs",
  favs: "maxtv.favs",
  theme: "maxtv.theme",
  seenIntro: "maxtv.seenIntro",
};

export function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
export function save(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* full */ }
}
export const store = {
  profiles: () => load<Profile[]>(K.profiles, []).filter((p) => p.id !== "demo"),
  setProfiles: (p: Profile[]) => save(K.profiles, p),
  active: () => load<string | null>(K.active, null),
  setActive: (id: string | null) => save(K.active, id),
  subs: () => load<Subscription[]>(K.subs, []),
  setSubs: (s: Subscription[]) => save(K.subs, s),
  favs: () => load<string[]>(K.favs, []),
  setFavs: (f: string[]) => save(K.favs, f),
  theme: () => load<string>(K.theme, "gold"),
  setTheme: (t: string) => save(K.theme, t),
};

export const THEMES = [
  { id: "gold", name: "ذهبي كلاسيكي", desc: "تصميم MAX TV الأصلي بلمعان ذهبي", accent: "#e9b949", bg: "linear-gradient(135deg,#8a6f2d,#241d0c)" },
  { id: "ruby", name: "ياقوتي", desc: "أحمر دافئ لعشاق السينما", accent: "#e05252", bg: "linear-gradient(135deg,#7c3a2c,#200f0b)" },
  { id: "emerald", name: "زمردي", desc: "أخضر هادئ لمشاهدة مريحة", accent: "#3fc08a", bg: "linear-gradient(135deg,#2f6b4d,#0c1f16)" },
  { id: "midnight", name: "ليلي", desc: "أزرق عميق للسهرات الطويلة", accent: "#5aa7e8", bg: "linear-gradient(135deg,#2b4a6b,#0b1420)" },
];
