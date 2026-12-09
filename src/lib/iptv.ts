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

export interface MediaItem {
  id: string;
  title: string;
  en: string;
  year: number;
  rating: number;
  genre: string;
  desc: string;
  url: string;
  hue: number;
  kind: "movie" | "series";
  episodes?: number;
}

export interface Match {
  id: string;
  league: string;
  round: string;
  time: string;
  countdown: string;
  teamA: string;
  teamB: string;
  hueA: number;
  hueB: number;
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
  profiles: () => load<Profile[]>(K.profiles, [{ id: "demo", name: "Demo", hue: 8 }]),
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

// ---------------- demo content (public test streams) ----------------
export const DEMO_CHANNELS: Channel[] = [
  { id: "d1", name: "MAX مباشر 1", logo: "", group: "عام", url: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8", subName: "MAX TV" },
  { id: "d2", name: "MAX أكشن", logo: "", group: "أفلام", url: "https://bitdash-a.akamaihd.net/content/sintel/hls/playlist.m3u8", subName: "MAX TV" },
  { id: "d3", name: "MAX وثائقي", logo: "", group: "وثائقي", url: "https://demo.unified-streaming.com/k8s/features/stable/video/tears-of-steel/tears-of-steel.ism/.m3u8", subName: "MAX TV" },
  { id: "d4", name: "MAX رياضة HD", logo: "", group: "رياضة", url: "https://cph-p2p-msl.akamaized.net/hls/live/2000341/test/master.m3u8", subName: "MAX TV" },
  { id: "d5", name: "MAX أخبار", logo: "", group: "أخبار", url: "https://moctobpltc-i.akamaihd.net/hls/live/571329/eight/playlist.m3u8", subName: "MAX TV" },
  { id: "d6", name: "MAX أطفال", logo: "", group: "أطفال", url: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8", subName: "MAX TV" },
];

const GTV = "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/";

export const DEMO_MEDIA: MediaItem[] = [
  {
    id: "m1", title: "أرنب كبير", en: "Big Buck Bunny", year: 2008, rating: 6.4, genre: "رسوم متحركة",
    desc: "حياة أرنب كبير ولطيف تنقلب عندما يلتقي بثلاثة قوارض متنمرة: فرانك ورينكي وكاميرا. يقرّر الأرنب الردّ بطريقته الخاصة في مغامرة كوميدية عائلية.",
    url: GTV + "BigBuckBunny.mp4", hue: 95, kind: "movie",
  },
  {
    id: "m2", title: "سينتل", en: "Sintel", year: 2010, rating: 7.1, genre: "فانتازيا · مغامرة",
    desc: "فتاة وحيدة تبحث عن تنين صغير أنقذته من الأسر، في رحلة ملحمية عبر جبال الثلج والصحاري تكشف معنى التضحية.",
    url: GTV + "Sintel.mp4", hue: 18, kind: "movie",
  },
  {
    id: "m3", title: "دموع الفولاذ", en: "Tears of Steel", year: 2012, rating: 6.8, genre: "خيال علمي",
    desc: "في مستقبل تسيطر فيه الآلات على العالم، يحاول فريق من العلماء إعادة كتابة ذكرى قديمة لإنقاذ البشرية من الفناء.",
    url: GTV + "TearsOfSteel.mp4", hue: 205, kind: "movie",
  },
  {
    id: "m4", title: "حلم الفيلة", en: "Elephants Dream", year: 2006, rating: 6.1, genre: "رسوم متحركة",
    desc: "شخصيتان تستكشفان آلة غريبة لا نهائية، في أول فيلم مفتوح المصدر بتاريخ الرسوم ثلاثية الأبعاد.",
    url: GTV + "ElephantsDream.mp4", hue: 275, kind: "movie",
  },
  {
    id: "m5", title: "مغامرة أكبر", en: "For Bigger Fun", year: 2013, rating: 6.0, genre: "تشويق",
    desc: "إثارة قصيرة مليئة بالأكشن والمشاهد النارية تختبر حدود الشاشة التي تشاهدها الآن.",
    url: GTV + "ForBiggerFun.mp4", hue: 350, kind: "movie",
  },
  {
    id: "s1", title: "شارع الغد", en: "Street of Tomorrow", year: 2024, rating: 8.2, genre: "دراما · إثارة",
    desc: "مسلسل تشويقي يتابع خمس عائلات في حي واحد تكشف أسرارها حلقة بعد حلقة.",
    url: GTV + "ForBiggerEscapes.mp4", hue: 150, kind: "series", episodes: 12,
  },
  {
    id: "s2", title: "ليلة الصحراء", en: "Desert Night", year: 2023, rating: 7.6, genre: "غموض",
    desc: "محققة شابة تعود إلى مسقط رأسها الصحراوي لحلّ لغز اختفاءٍ عمره عشرون عامًا.",
    url: GTV + "ForBiggerBlazes.mp4", hue: 35, kind: "series", episodes: 8,
  },
  {
    id: "s3", title: "وراء الجبل", en: "Beyond the Peak", year: 2025, rating: 8.8, genre: "مغامرة",
    desc: "رحلة تسلّق تتحول إلى صراع بقاء عندما تهبّ عاصفة لم تكن في الحسبان.",
    url: GTV + "ForBiggerJoyrides.mp4", hue: 220, kind: "series", episodes: 10,
  },
];

export const DEMO_MATCHES: Match[] = [
  { id: "g1", league: "دوري أبطال العرب", round: "الجولة 10", time: "اليوم 1:15 م", countdown: "بعد ساعتين و34 د", teamA: "الشباب الرياضي", teamB: "الصفا", hueA: 145, hueB: 230 },
  { id: "g2", league: "الدوري اللبناني", round: "الجولة 10", time: "اليوم 1:45 م", countdown: "بعد 3 س و4 د", teamA: "الأنصار اللبناني", teamB: "العهد", hueA: 120, hueB: 0 },
  { id: "g3", league: "الدوري السوري", round: "الجولة 9", time: "اليوم 2:00 م", countdown: "بعد 3 س و19 د", teamA: "الاتحاد", teamB: "Hottin", hueA: 15, hueB: 210 },
  { id: "g4", league: "كأس الخليج", round: "نصف النهائي", time: "غدًا 6:30 م", countdown: "بعد يوم وساعة", teamA: "النسور", teamB: "الوحدة", hueA: 45, hueB: 265 },
  { id: "g5", league: "الدوري المغربي", round: "الجولة 12", time: "غدًا 9:00 م", countdown: "بعد يوم و4 س", teamA: "الرجاء", teamB: "الوداد", hueA: 130, hueB: 350 },
];

export const THEMES = [
  { id: "gold", name: "ذهبي كلاسيكي", desc: "تصميم MAX TV الأصلي بلمعان ذهبي", accent: "#e9b949", bg: "linear-gradient(135deg,#8a6f2d,#241d0c)" },
  { id: "ruby", name: "ياقوتي", desc: "أحمر دافئ لعشاق السينما", accent: "#e05252", bg: "linear-gradient(135deg,#7c3a2c,#200f0b)" },
  { id: "emerald", name: "زمردي", desc: "أخضر هادئ لمشاهدة مريحة", accent: "#3fc08a", bg: "linear-gradient(135deg,#2f6b4d,#0c1f16)" },
  { id: "midnight", name: "ليلي", desc: "أزرق عميق للسهرات الطويلة", accent: "#5aa7e8", bg: "linear-gradient(135deg,#2b4a6b,#0b1420)" },
];
