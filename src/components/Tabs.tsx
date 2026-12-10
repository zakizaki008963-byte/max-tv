import { useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Clapperboard, Clock, Film, Heart, LayoutGrid, Plus, Search, Trophy, Tv } from "lucide-react";
import type { Channel, EpgItem, Subscription } from "../lib/iptv";
import { fetchShortEpg } from "../lib/iptv";
import type { PlayTarget } from "./Player";
import { useIsTV } from "../hooks/useTV";

// ---------- HOME ----------
export type TabId = "home" | "movies" | "series" | "channels" | "sports" | "list";

function ChannelChip({ c, onClick }: { c: Channel; onClick: () => void }) {
  return (
    <button onClick={onClick} className="shrink-0 w-32 panel rounded-2xl p-3 flex flex-col items-center gap-2 card-hover">
      <ChannelLogo c={c} />
      <span className="text-xs font-bold text-center line-clamp-2 min-h-[2rem]">{c.name}</span>
    </button>
  );
}

export function HomeTab({
  name, channels, subs, favs, recents, onGo, onAdd, onWatch, onSetFavs, onPlay,
}: {
  name: string; channels: Channel[]; subs: Subscription[]; favs: string[]; recents: string[];
  onGo: (t: TabId) => void; onAdd: () => void; onWatch: (id: string) => void;
  onSetFavs: (ids: string[]) => void; onPlay: (t: PlayTarget) => void;
}) {
  const byId = useMemo(() => new Map(channels.map((c) => [c.id, c] as const)), [channels]);
  const recent = useMemo(() => recents.map((id) => byId.get(id)).filter((c): c is Channel => !!c).slice(0, 20), [recents, byId]);
  const fav = useMemo(() => favs.map((id) => byId.get(id)).filter((c): c is Channel => !!c).slice(0, 30), [favs, byId]);

  const play = (c: Channel, group: string) => {
    onWatch(c.id);
    onPlay({
      url: c.url, title: c.name, subtitle: c.group, live: true,
      channels, index: Math.max(channels.findIndex((x) => x.id === c.id), 0), group, favs,
      onResult: (r) => { if (r.favs) onSetFavs(r.favs); r.watched?.forEach((id) => onWatch(id)); },
    });
  };

  const quick: { id: TabId; label: string; icon: typeof Tv }[] = [
    { id: "channels", label: "القنوات المباشرة", icon: Tv },
    { id: "movies", label: "الأفلام", icon: Film },
    { id: "series", label: "المسلسلات", icon: Clapperboard },
    { id: "sports", label: "الرياضة", icon: Trophy },
  ];

  return (
    <div className="px-5 pb-8 space-y-6">
      <div className="panel rounded-3xl p-6">
        <h2 className="font-display text-3xl">أهلًا {name}</h2>
        {subs.length ? (
          <>
            <p className="text-[var(--cream-dim)] mt-1.5">{channels.length.toLocaleString("ar")} قناة من {subs.length} حساب</p>
            <button onClick={onAdd} className="glass rounded-full px-5 py-2.5 font-extrabold mt-4 inline-flex items-center gap-2 text-sm">
              <Plus size={16} /> إضافة حساب آخر
            </button>
          </>
        ) : (
          <>
            <p className="text-[var(--cream-dim)] mt-1.5">أدخل كود Xtream أو رابط M3U وسيعمل كل شيء مباشرة.</p>
            <button onClick={onAdd} className="btn-gold rounded-full px-6 py-3 font-extrabold mt-4 inline-flex items-center gap-2">
              <Plus size={18} /> إضافة اشتراك
            </button>
          </>
        )}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {quick.map((q) => (
          <button key={q.id} onClick={() => onGo(q.id)} className="panel rounded-2xl p-5 flex flex-col items-center gap-2 card-hover">
            <q.icon size={30} className="text-[var(--accent)]" />
            <span className="font-extrabold">{q.label}</span>
          </button>
        ))}
      </div>

      {recent.length > 0 && (
        <section>
          <h3 className="font-extrabold text-lg mb-3 flex items-center gap-2"><Clock size={18} /> آخر ما شاهدت</h3>
          <div className="flex gap-3 scroll-x pb-2">{recent.map((c) => <ChannelChip key={c.id} c={c} onClick={() => play(c, "__recent")} />)}</div>
        </section>
      )}
      {fav.length > 0 && (
        <section>
          <h3 className="font-extrabold text-lg mb-3 flex items-center gap-2"><Heart size={18} /> المفضلة</h3>
          <div className="flex gap-3 scroll-x pb-2">{fav.map((c) => <ChannelChip key={c.id} c={c} onClick={() => play(c, "__fav")} />)}</div>
        </section>
      )}
    </div>
  );
}

// ---------- CHANNELS ----------
const epgCache = new Map<string, EpgItem[]>();

function ChannelInfo({ c, subs }: { c: Channel | null; subs: Subscription[] }) {
  const [epg, setEpg] = useState<EpgItem[] | null>(null);
  useEffect(() => {
    setEpg(null);
    if (!c) return;
    const sub = subs.find((s) => s.name === c.subName);
    const sid = c.id.startsWith("x") ? c.id.split(":")[1] : "";
    if (!sub || sub.type !== "xtream" || !sid) { setEpg([]); return; }
    const key = c.id;
    const hit = epgCache.get(key);
    if (hit) { setEpg(hit); return; }
    let alive = true;
    const t = setTimeout(() => {
      fetchShortEpg(sub, sid).then((r) => { epgCache.set(key, r); if (alive) setEpg(r); }).catch(() => { if (alive) setEpg([]); });
    }, 350);
    return () => { alive = false; clearTimeout(t); };
  }, [c, subs]);

  if (!c) {
    return <div className="panel rounded-2xl p-6 text-center text-[var(--cream-dim)] font-bold">اختر قناة لعرض البرنامج الحالي</div>;
  }
  const now = Date.now() / 1000;
  const cur = epg?.find((e) => e.start <= now && e.end > now) ?? epg?.[0];
  const nextUp = epg?.find((e) => cur && e.start >= cur.end);
  const pct = cur && cur.end > cur.start ? Math.max(0, Math.min(100, ((now - cur.start) / (cur.end - cur.start)) * 100)) : 0;
  const hm = (t: number) => new Date(t * 1000).toLocaleTimeString("ar", { hour: "2-digit", minute: "2-digit" });
  return (
    <div className="panel rounded-2xl p-5 flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <ChannelLogo c={c} />
        <div className="min-w-0">
          <div className="font-extrabold text-lg truncate">{c.name}</div>
          <div className="text-xs text-[var(--cream-dim)] truncate">{c.group}</div>
        </div>
      </div>
      {epg === null ? (
        <p className="text-sm text-[var(--cream-dim)]">جارٍ تحميل دليل البرامج...</p>
      ) : cur ? (
        <>
          <div>
            <div className="text-xs text-[var(--accent)] font-extrabold mb-1">الآن · {hm(cur.start)} – {hm(cur.end)}</div>
            <div className="font-bold leading-snug">{cur.title}</div>
            <div className="h-1.5 rounded-full bg-white/15 mt-2 overflow-hidden"><div className="h-full accent-bg" style={{ width: pct + "%" }} /></div>
            {cur.desc && <p className="text-xs text-white/65 mt-2 line-clamp-4">{cur.desc}</p>}
          </div>
          {nextUp && <div className="text-xs text-[var(--cream-dim)]"><b className="text-white/80">التالي ·</b> {hm(nextUp.start)} {nextUp.title}</div>}
        </>
      ) : (
        <p className="text-sm text-[var(--cream-dim)]">لا يوجد دليل برامج لهذه القناة.</p>
      )}
      <p className="text-xs text-[var(--cream-dim)] pt-1 border-t border-white/10">اضغط OK للمشاهدة</p>
    </div>
  );
}
function ChannelLogo({ c }: { c: Channel }) {
  const [bad, setBad] = useState(false);
  if (c.logo && !bad) {
    return <img src={c.logo} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBad(true)} className="w-11 h-11 rounded-lg object-contain bg-white/90 p-0.5 shrink-0" />;
  }
  return <span className="w-11 h-11 rounded-lg shrink-0 grid place-items-center font-display text-xl accent-bg">{(c.name.match(/[A-Za-z0-9\u0600-\u06FF]/)?.[0] ?? "•").toUpperCase()}</span>;
}

const SPORT_RE = /sport|bein|\bssc\b|dazn|espn|eurosport|arryadia|alkass|\bnba\b|\bufc\b|رياض|كأس|دوري/i;

export function ChannelsTab({
  channels: all, subs, favs, onFav, recents, onWatch, onSetFavs, onPlay, initialGroup = "__all", sports = false,
}: {
  subs: Subscription[];
  channels: Channel[]; favs: string[]; onFav: (id: string) => void;
  recents: string[]; onWatch: (id: string) => void; onSetFavs: (ids: string[]) => void;
  onPlay: (t: PlayTarget) => void; initialGroup?: string; sports?: boolean;
}) {
  const channels = useMemo(() => (sports ? all.filter((c) => SPORT_RE.test(c.group) || SPORT_RE.test(c.name)) : all), [all, sports]);
  const tv = useIsTV();
  const [wide, setWide] = useState(() => window.matchMedia("(min-width: 1180px)").matches);
  useEffect(() => {
    const m = window.matchMedia("(min-width: 1180px)");
    const f = () => setWide(m.matches);
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, []);
  const [focusCh, setFocusCh] = useState<Channel | null>(null);
  const [q, setQ] = useState("");
  const dq = useDeferredValue(q);
  const [group, setGroup] = useState(initialGroup);
  const [source, setSource] = useState("__all");
  const [limit, setLimit] = useState(80);
  const listRef = useRef<HTMLDivElement>(null);

  const sources = useMemo(() => Array.from(new Set(channels.map((c) => c.subName ?? "").filter(Boolean))), [channels]);
  const pool = useMemo(() => (source === "__all" ? channels : channels.filter((c) => c.subName === source)), [channels, source]);
  const groups = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of pool) m.set(c.group, (m.get(c.group) ?? 0) + 1);
    return Array.from(m.entries());
  }, [pool]);
  const favSet = useMemo(() => new Set(favs), [favs]);

  const list = useMemo(() => {
    let base: Channel[];
    if (group === "__all") base = pool;
    else if (group === "__fav") base = pool.filter((c) => favSet.has(c.id));
    else if (group === "__recent") {
      const m = new Map(pool.map((c) => [c.id, c] as const));
      base = recents.map((id) => m.get(id)).filter((c): c is Channel => !!c);
    } else base = pool.filter((c) => c.group === group);
    const s = dq.trim().toLowerCase();
    return s ? base.filter((c) => c.name.toLowerCase().includes(s)) : base;
  }, [pool, group, dq, favSet, recents]);

  useEffect(() => { setLimit(80); listRef.current?.scrollTo({ top: 0 }); }, [group, source, dq]);

  const play = (i: number) => {
    const c = list[i];
    onWatch(c.id);
    const idx = pool.findIndex((x) => x.id === c.id);
    onPlay({
      url: c.url, title: c.name, subtitle: c.group, live: true,
      channels: pool, index: Math.max(idx, 0), group, favs,
      onResult: (r) => {
        if (r.favs) onSetFavs(r.favs);
        r.watched?.forEach((id) => onWatch(id));
      },
    });
  };

  const catBtn = (id: string, label: string, count: number, icon?: ReactNode) => (
    <button
      key={id}
      onClick={() => setGroup(id)}
      className={tv
        ? `w-full flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-right font-bold transition ${group === id ? "btn-gold" : "glass text-white/85 hover:bg-white/15"}`
        : `shrink-0 flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-bold transition ${group === id ? "btn-gold" : "glass text-white/80 hover:bg-white/15"}`}
    >
      {icon}
      <span className={tv ? "flex-1 truncate" : ""}>{label}</span>
      <span className="text-[11px] opacity-70">{count}</span>
    </button>
  );

  const cats = (
    <>
      {catBtn("__all", "كل القنوات", pool.length, <LayoutGrid size={15} />)}
      {catBtn("__fav", "المفضلة", pool.filter((c) => favSet.has(c.id)).length, <Heart size={15} />)}
      {catBtn("__recent", "الأخيرة", recents.length, <Clock size={15} />)}
      {tv && <div className="text-xs font-extrabold text-[var(--cream-dim)] px-1 pt-3 pb-1">الأقسام</div>}
      {groups.map(([g, n]) => catBtn(g, g, n))}
    </>
  );

  return (
    <div className={`h-full min-h-0 px-5 pb-4 flex gap-4 ${tv ? "flex-row" : "flex-col"}`}>
      {tv && <aside className="w-56 shrink-0 overflow-y-auto scroll-y flex flex-col gap-1.5 pb-2">{cats}</aside>}

      <section className="flex-1 min-w-0 min-h-0 flex flex-col">
        <div className="relative mb-3 shrink-0">
          <Search size={18} className="absolute right-4 top-1/2 -translate-y-1/2 text-[var(--cream-dim)]" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="ابحث باسم القناة..."
            className="w-full glass rounded-full py-3 pr-11 pl-4 text-white placeholder:text-[var(--cream-dim)]/70 outline-none focus:border-[var(--accent)]"
          />
        </div>

        {sources.length > 1 && (
          <div className="flex gap-2 scroll-x pb-2 shrink-0">
            {["__all", ...sources].map((s) => (
              <button key={s} onClick={() => { setSource(s); setGroup("__all"); }} className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-extrabold transition ${source === s ? "accent-bg" : "glass text-white/70 hover:bg-white/15"}`}>
                {s === "__all" ? "كل الحسابات" : s}
              </button>
            ))}
          </div>
        )}

        {!tv && <div className="flex gap-2 scroll-x pb-3 shrink-0">{cats}</div>}

        {list.length === 0 ? (
          <div className="text-center py-16 text-[var(--cream-dim)]">
            <Tv size={44} className="mx-auto mb-3 opacity-40" />
            <p className="font-bold">{group === "__fav" ? "لا توجد قنوات مفضلة بعد" : group === "__recent" ? "لم تشاهد أي قناة بعد" : "لا توجد قنوات مطابقة"}</p>
            <p className="text-sm mt-1">{sports ? "لا توجد قنوات رياضية في حساباتك." : "أضِف كود Xtream أو رابط M3U من صفحة الاشتراكات."}</p>
          </div>
        ) : (
          <div
            ref={listRef}
            className="flex-1 min-h-0 overflow-y-auto scroll-y space-y-2 pb-4"
            onScroll={(e) => {
              const el = e.currentTarget;
              if (el.scrollHeight - el.scrollTop - el.clientHeight < 600) setLimit((l) => (l < list.length ? l + 80 : l));
            }}
          >
            {list.slice(0, limit).map((c, i) => (
              <div key={c.id} className="flex items-center gap-2">
                <button onClick={() => play(i)} onFocus={() => tv && setFocusCh(c)} onMouseEnter={() => tv && setFocusCh(c)} className="flex-1 min-w-0 panel rounded-xl flex items-center gap-3 px-3 py-2.5 text-right card-hover focus:ring-4 focus:ring-[var(--accent)]">
                  <span className="w-10 text-center font-display text-lg text-white/60 shrink-0">{c.num ?? i + 1}</span>
                  <ChannelLogo c={c} />
                  <span className="flex-1 min-w-0">
                    <span className="block font-bold truncate">{c.name}</span>
                    <span className="block text-xs text-[var(--cream-dim)] truncate">{c.group}</span>
                  </span>
                  <span className="shrink-0 bg-[var(--live)] text-white text-[10px] font-extrabold px-2 py-0.5 rounded-full">مباشر</span>
                </button>
                <button onClick={() => onFav(c.id)} aria-label="المفضلة" className={`shrink-0 rounded-full p-2.5 transition ${favSet.has(c.id) ? "accent-bg" : "glass text-white/70 hover:text-white"}`}>
                  <Heart size={18} fill={favSet.has(c.id) ? "currentColor" : "none"} />
                </button>
              </div>
            ))}
            {limit < list.length && (
              <button onClick={() => setLimit((l) => l + 120)} className="w-full glass rounded-xl py-3 font-bold text-sm">
                عرض المزيد ({list.length - limit})
              </button>
            )}
          </div>
        )}
      </section>
      {tv && wide && <aside className="w-80 shrink-0 overflow-y-auto scroll-y pb-2"><ChannelInfo c={focusCh} subs={subs} /></aside>}
    </div>
  );
}

// ---------- MOVIES / SERIES ----------
