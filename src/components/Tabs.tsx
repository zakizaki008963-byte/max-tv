import { useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { CalendarDays, Check, Clapperboard, Clock, Film, Heart, LayoutGrid, Info, MapPin, Play, Plus, Search, Star, Trophy, Tv } from "lucide-react";
import type { Channel, Match, MediaItem } from "../lib/iptv";
import type { PlayTarget } from "./Player";
import { useIsTV } from "../hooks/useTV";

// ---------- shared bits ----------
export function Poster({ item, className = "" }: { item: MediaItem; className?: string }) {
  return (
    <div
      className={`relative overflow-hidden rounded-xl ${className}`}
      style={{
        background: `linear-gradient(155deg, hsl(${item.hue} 62% 42%), hsl(${(item.hue + 45) % 360} 70% 20%) 70%, hsl(${item.hue} 80% 10%))`,
      }}
    >
      <div className="absolute inset-0 opacity-25" style={{ backgroundImage: "radial-gradient(circle at 75% 15%, rgba(255,255,255,0.5), transparent 45%)" }} />
      <div className="absolute inset-0 grid place-items-center">
        {item.kind === "movie" ? <Film size={44} className="text-white/25" /> : <Clapperboard size={44} className="text-white/25" />}
      </div>
      <div className="absolute inset-x-0 bottom-0 p-2.5 bg-gradient-to-t from-black/85 to-transparent">
        <div className="font-display text-base leading-tight truncate">{item.title}</div>
        <div className="text-[10px] text-white/60" dir="ltr">{item.en}</div>
      </div>
      <div className="absolute top-2 right-2 bg-[#f5c518] text-black text-[10px] font-extrabold px-1.5 py-0.5 rounded flex items-center gap-0.5">
        <Star size={9} fill="currentColor" /> {item.rating}
      </div>
    </div>
  );
}

function LiveTriangle({ size = 64 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className="-scale-x-100 drop-shadow-[0_6px_18px_rgba(0,0,0,0.5)]">
      <defs>
        <linearGradient id="lt" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--accent-2)" />
          <stop offset="1" stopColor="var(--accent-deep)" />
        </linearGradient>
      </defs>
      <path d="M18 10 52 32 18 54Z" fill="url(#lt)" />
    </svg>
  );
}

// ---------- HOME ----------
export function HomeTab({
  media, channels, matches, favs, onFav, onPlay,
}: {
  media: MediaItem[]; channels: Channel[]; matches: Match[]; favs: string[];
  onFav: (id: string) => void; onPlay: (t: PlayTarget) => void;
}) {
  const [idx, setIdx] = useState(0);
  const featured = media.filter((m) => m.kind === "movie");
  const item = featured[idx % featured.length];
  const isFav = favs.includes(item.id);

  return (
    <div className="pb-6">
      {/* hero */}
      <div className="relative h-[440px] lg:h-[560px] overflow-hidden anim-rise">
        <div className="absolute inset-0 transition-all duration-700" style={{ background: `linear-gradient(150deg, hsl(${item.hue} 55% 38%), hsl(${(item.hue + 50) % 360} 65% 16%) 75%)` }} />
        <div className="absolute inset-0" style={{ backgroundImage: "radial-gradient(circle at 70% 20%, rgba(255,255,255,0.22), transparent 50%)" }} />
        <div className="absolute inset-0 bg-gradient-to-t from-[var(--bg-3)] via-transparent to-black/40" />
        <Film size={260} className="absolute left-6 bottom-10 text-white/10" />

        <div className="absolute inset-x-0 bottom-0 p-5">
          <div className="flex items-center gap-2 mb-3 anim-rise">
            <span className="accent-bg text-xs font-extrabold px-3 py-1 rounded-full">جديد</span>
            <span className="text-sm text-[var(--cream-dim)]">فيلم جديد</span>
          </div>
          <h2 className="font-display text-6xl leading-none text-[#4fc3f7] mb-4" style={{ textShadow: "0 0 24px rgba(79,195,247,0.5), 2px 3px 0 rgba(0,0,0,0.4)" }}>
            {item.title}
          </h2>
          <div className="flex items-center gap-2.5 flex-wrap text-sm mb-3">
            <span className="bg-[#f5c518] text-black font-extrabold px-3 py-1 rounded-lg flex items-center gap-1"><Star size={13} fill="currentColor" /> {item.rating}<span className="opacity-60 font-bold">/10</span></span>
            <span className="glass rounded-lg px-2.5 py-1 font-bold">G</span>
            <span className="text-[var(--cream)]/90">{item.year} · {item.genre}</span>
          </div>
          <p className="text-sm text-[var(--cream)]/85 leading-relaxed max-w-md mb-5 line-clamp-2">{item.desc}</p>

          <div className="flex items-center gap-3 flex-wrap">
            <button onClick={() => onPlay({ url: item.url, title: item.title, subtitle: item.en })} className="btn-gold rounded-xl px-6 py-3 font-extrabold flex items-center gap-2">
              <Play size={18} fill="currentColor" /> شاهد الآن
            </button>
            <button className="glass rounded-xl px-5 py-3 font-bold text-white/90 flex items-center gap-2 hover:bg-white/15 transition">
              <Info size={17} /> التفاصيل
            </button>
            <button onClick={() => onFav(item.id)} className={`glass rounded-xl px-4 py-3 font-bold flex items-center gap-2 transition hover:bg-white/15 ${isFav ? "text-[var(--accent)]" : "text-white/90"}`}>
              {isFav ? <Check size={17} /> : <Plus size={17} />} قائمتي
            </button>
          </div>

          {/* thumbnails */}
          <div className="mt-5 flex gap-3 scroll-x" dir="rtl">
            {featured.map((m, i) => (
              <button key={m.id} onClick={() => setIdx(i)} className={`shrink-0 w-32 transition-all ${i === idx % featured.length ? "ring-2 ring-white rounded-xl scale-105" : "opacity-70 hover:opacity-100"}`}>
                <Poster item={m} className="h-20" />
              </button>
            ))}
          </div>
          <div className="text-left text-xs text-[var(--cream-dim)] mt-2">أحدث الإضافات · {idx + 1} / {featured.length}</div>
        </div>
      </div>

      {/* live channels strip */}
      <section className="px-5 mt-6">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-display text-2xl flex items-center gap-2"><Tv size={20} className="accent-text" /> قنوات مباشرة الآن</h3>
          <span className="text-xs text-[var(--cream-dim)] bg-white/5 rounded-full px-3 py-1 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--live)] live-dot" /> {channels.length} قناة
          </span>
        </div>
        <div className="flex gap-3 scroll-x pb-2">
          {channels.slice(0, 8).map((c) => (
            <button key={c.id} onClick={() => onPlay({ url: c.url, title: c.name, subtitle: c.group, live: true })} className="shrink-0 w-40 panel rounded-xl p-3 card-hover text-right">
              <div className="h-20 rounded-lg grid place-items-center mb-2" style={{ background: "linear-gradient(160deg,#1e1a12,#0c0a06)" }}>
                <LiveTriangle size={40} />
              </div>
              <div className="font-bold text-sm truncate">{c.name}</div>
              <div className="text-[11px] text-[var(--cream-dim)] flex items-center justify-between">
                <span className="truncate">{c.group}</span>
                <span className="text-[var(--live)] font-extrabold text-[9px]">مباشر</span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* matches strip */}
      <section className="px-5 mt-6">
        <h3 className="font-display text-2xl flex items-center gap-2 mb-3"><Trophy size={20} className="accent-text" /> مباريات اليوم</h3>
        <div className="flex gap-3 scroll-x pb-2">
          {matches.map((m) => (
            <div key={m.id} className="shrink-0 w-64 glass rounded-xl p-3.5">
              <div className="flex items-center justify-between text-[11px] mb-3">
                <span className="accent-bg font-extrabold px-2 py-0.5 rounded">{m.time}</span>
                <span className="text-[var(--cream-dim)]">{m.league}</span>
              </div>
              <div className="flex items-center justify-between">
                <TeamBadge name={m.teamB} hue={m.hueB} />
                <span className="font-display text-xl text-white/80">VS</span>
                <TeamBadge name={m.teamA} hue={m.hueA} />
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="mx-5 mt-6 glass rounded-xl p-4 flex items-center gap-3">
        <MapPin size={20} className="accent-text shrink-0" />
        <div>
          <div className="font-bold text-sm">بثّ مستقر بجودة تصل إلى 4K</div>
          <div className="text-xs text-[var(--cream-dim)]">يدعم MAX TV قوائم M3U وأكواد Xtream من أي مزوّد.</div>
        </div>
      </div>
    </div>
  );
}

function TeamBadge({ name, hue }: { name: string; hue: number }) {
  return (
    <div className="flex flex-col items-center gap-1.5 w-16">
      <div className="w-12 h-12 rounded-full grid place-items-center font-display text-lg text-white shadow-lg" style={{ background: `linear-gradient(140deg, hsl(${hue} 65% 50%), hsl(${hue} 70% 28%))` }}>
        {name.charAt(0)}
      </div>
      <span className="text-xs font-bold text-center truncate w-full">{name}</span>
    </div>
  );
}

// ---------- CHANNELS ----------
function ChannelLogo({ c }: { c: Channel }) {
  const [bad, setBad] = useState(false);
  if (c.logo && !bad) {
    return <img src={c.logo} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBad(true)} className="w-11 h-11 rounded-lg object-contain bg-white/90 p-0.5 shrink-0" />;
  }
  return <span className="w-11 h-11 rounded-lg shrink-0 grid place-items-center font-display text-xl accent-bg">{(c.name.match(/[A-Za-z0-9\u0600-\u06FF]/)?.[0] ?? "•").toUpperCase()}</span>;
}

export function ChannelsTab({
  channels, favs, onFav, recents, onWatch, onPlay,
}: {
  channels: Channel[]; favs: string[]; onFav: (id: string) => void;
  recents: string[]; onWatch: (id: string) => void; onPlay: (t: PlayTarget) => void;
}) {
  const tv = useIsTV();
  const [q, setQ] = useState("");
  const dq = useDeferredValue(q);
  const [group, setGroup] = useState("__all");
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
    const from = Math.max(0, i - 150);
    const to = Math.min(list.length, i + 150);
    onPlay({
      url: c.url, title: c.name, subtitle: c.group, live: true,
      playlist: list.slice(from, to).map((x) => ({ url: x.url, name: x.name })),
      index: i - from,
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
      {tv && <aside className="w-64 shrink-0 overflow-y-auto scroll-y flex flex-col gap-1.5 pb-2">{cats}</aside>}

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
            <p className="text-sm mt-1">أضِف حساب Xtream أو رابط M3U من صفحة الاشتراكات.</p>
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
                <button onClick={() => play(i)} className="flex-1 min-w-0 panel rounded-xl flex items-center gap-3 px-3 py-2.5 text-right card-hover">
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
    </div>
  );
}

// ---------- MOVIES / SERIES ----------
export function MediaTab({ items, favs, onFav, onPlay }: { items: MediaItem[]; favs: string[]; onFav: (id: string) => void; onPlay: (t: PlayTarget) => void }) {
  const [q, setQ] = useState("");
  const list = items.filter((m) => m.title.includes(q) || m.en.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="px-5 pb-6">
      <div className="relative mb-5">
        <Search size={18} className="absolute right-4 top-1/2 -translate-y-1/2 text-[var(--cream-dim)]" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحث عن عنوان..." className="w-full glass rounded-full py-3 pr-11 pl-4 outline-none focus:border-[var(--accent)] placeholder:text-[var(--cream-dim)]/70" />
      </div>
      <div className="grid grid-cols-3 gap-3 lg:grid-cols-5 lg:gap-5">
        {list.map((m, i) => (
          <div key={m.id} className="relative anim-rise" style={{ animationDelay: `${Math.min(i * 0.05, 0.4)}s` }}>
            <button onClick={() => onPlay({ url: m.url, title: m.title, subtitle: `${m.year} · ${m.genre}` })} className="w-full card-hover block">
              <Poster item={m} className="aspect-[2/3]" />
            </button>
            <button onClick={() => onFav(m.id)} className={`absolute top-2 left-2 rounded-full p-1.5 backdrop-blur transition ${favs.includes(m.id) ? "bg-[var(--accent)] text-black" : "bg-black/50 text-white/80 hover:text-white"}`}>
              <Heart size={13} fill={favs.includes(m.id) ? "currentColor" : "none"} />
            </button>
            {m.kind === "series" && m.episodes && (
              <span className="absolute bottom-12 right-2 glass text-[10px] font-bold px-1.5 py-0.5 rounded">{m.episodes} حلقة</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------- SPORTS ----------
export function SportsTab({ matches, onPlay, channels }: { matches: Match[]; onPlay: (t: PlayTarget) => void; channels: Channel[] }) {
  const sportChannel = channels.find((c) => c.group.includes("رياضة")) ?? channels[0];
  return (
    <div className="px-5 pb-6">
      <div className="flex items-center gap-3 mb-1 anim-rise">
        <Trophy size={30} className="accent-text" />
        <h2 className="font-display text-4xl text-[var(--cream)]">رياضة</h2>
      </div>
      <div className="mb-5 anim-rise d1">
        <div className="font-extrabold text-xl">مباريات اليوم</div>
        <div className="text-sm text-[var(--cream-dim)]">{matches.length * 7 + 1} مباراة</div>
      </div>

      {sportChannel && (
        <button onClick={() => onPlay({ url: sportChannel.url, title: sportChannel.name, subtitle: "بث رياضي مباشر", live: true })} className="w-full mb-5 rounded-xl btn-gold py-3 font-extrabold flex items-center justify-center gap-2 anim-rise d2">
          <Play size={17} fill="currentColor" /> تشغيل القناة الرياضية
        </button>
      )}

      <div className="space-y-4 lg:space-y-0 lg:grid lg:grid-cols-2 lg:gap-5">
        {matches.map((m, i) => (
          <div key={m.id} className="glass rounded-2xl p-4 card-hover anim-rise" style={{ animationDelay: `${0.1 + i * 0.07}s` }}>
            <div className="flex items-center justify-between mb-4 text-sm">
              <span className="text-[var(--cream-dim)]">{m.league} · {m.round}</span>
              <span className="accent-bg font-extrabold px-3 py-1 rounded-lg text-xs">{m.time}</span>
            </div>
            <div className="flex items-center justify-between">
              <TeamBadge name={m.teamB} hue={m.hueB} />
              <div className="text-center">
                <div className="font-display text-3xl text-white/85">VS</div>
                <div className="text-xs text-[var(--cream-dim)] mt-1 flex items-center gap-1"><CalendarDays size={11} /> {m.countdown}</div>
              </div>
              <TeamBadge name={m.teamA} hue={m.hueA} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------- MY LIST ----------
export function MyListTab({ media, favs, onFav, onPlay }: { media: MediaItem[]; favs: string[]; onFav: (id: string) => void; onPlay: (t: PlayTarget) => void }) {
  const list = media.filter((m) => favs.includes(m.id));
  if (list.length === 0)
    return (
      <div className="px-5 py-24 text-center text-[var(--cream-dim)] anim-rise">
        <Heart size={52} className="mx-auto mb-4 opacity-30" />
        <p className="font-display text-2xl text-[var(--cream)]">قائمتك فارغة</p>
        <p className="text-sm mt-2 max-w-xs mx-auto leading-relaxed">اضغط على أيقونة القلب في أي فيلم أو مسلسل لإضافته هنا ومشاهدته لاحقًا.</p>
      </div>
    );
  return (
    <div className="px-5 pb-6">
      <h2 className="font-display text-3xl mb-4 flex items-center gap-2"><Heart size={22} className="accent-text" fill="currentColor" /> قائمتي</h2>
      <div className="grid grid-cols-3 gap-3 lg:grid-cols-5 lg:gap-5">
        {list.map((m) => (
          <div key={m.id} className="relative anim-pop">
            <button onClick={() => onPlay({ url: m.url, title: m.title })} className="w-full card-hover block">
              <Poster item={m} className="aspect-[2/3]" />
            </button>
            <button onClick={() => onFav(m.id)} className="absolute top-2 left-2 rounded-full p-1.5 bg-[var(--accent)] text-black">
              <Heart size={13} fill="currentColor" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
