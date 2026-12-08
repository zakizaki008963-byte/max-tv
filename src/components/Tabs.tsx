import { useMemo, useState } from "react";
import { CalendarDays, Check, Clapperboard, Film, Heart, Info, MapPin, Play, Plus, Search, Star, Trophy, Tv } from "lucide-react";
import type { Channel, Match, MediaItem } from "../lib/iptv";
import type { PlayTarget } from "./Player";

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
export function ChannelsTab({ channels, onPlay }: { channels: Channel[]; onPlay: (t: PlayTarget) => void }) {
  const [q, setQ] = useState("");
  const [group, setGroup] = useState("الكل");
  const groups = useMemo(() => ["الكل", ...Array.from(new Set(channels.map((c) => c.group)))], [channels]);
  const list = channels.filter((c) => (group === "الكل" || c.group === group) && c.name.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="px-5 pb-6">
      <div className="relative mb-4 anim-rise">
        <Search size={18} className="absolute right-4 top-1/2 -translate-y-1/2 text-[var(--cream-dim)]" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="ابحث باسم القناة أو رقمها..."
          className="w-full glass rounded-full py-3.5 pr-11 pl-4 text-white placeholder:text-[var(--cream-dim)]/70 outline-none focus:border-[var(--accent)]"
        />
      </div>

      <div className="flex gap-2 scroll-x pb-3 mb-4">
        {groups.map((g) => (
          <button key={g} onClick={() => setGroup(g)} className={`shrink-0 rounded-full px-4 py-2 text-sm font-bold transition ${group === g ? "btn-gold" : "glass text-white/80 hover:bg-white/15"}`}>
            {g}
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <div className="text-center py-16 text-[var(--cream-dim)]">
          <Tv size={44} className="mx-auto mb-3 opacity-40" />
          <p className="font-bold">لا توجد قنوات مطابقة</p>
          <p className="text-sm mt-1">أضِف اشتراك M3U أو Xtream من صفحة الاشتراكات.</p>
        </div>
      ) : (
        <div className="space-y-4 lg:space-y-0 lg:grid lg:grid-cols-3 lg:gap-5">
          {list.map((c, i) => (
            <button key={c.id} onClick={() => onPlay({ url: c.url, title: c.name, subtitle: `${c.group} · ${c.subName ?? ""}`, live: true })} className="w-full panel rounded-2xl overflow-hidden card-hover anim-rise text-right" style={{ animationDelay: `${Math.min(i * 0.04, 0.4)}s` }}>
              <div className="relative h-44 grid place-items-center" style={{ background: "linear-gradient(160deg,#201b11,#0b0906 70%)" }}>
                <span className="absolute top-3 right-4 font-display text-2xl text-white/80">{i + 1}</span>
                <span className="absolute top-3 left-4 bg-[var(--live)] text-white text-xs font-extrabold px-3 py-1 rounded-full flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 bg-white rounded-full live-dot" /> مباشر
                </span>
                <div className="flex flex-col items-center gap-2">
                  <LiveTriangle size={72} />
                  <div className="font-display text-3xl tracking-wide">{c.name}</div>
                  <div className="accent-text text-xs font-extrabold tracking-[0.25em]">{(c.subName ?? "MAX TV").toUpperCase()}</div>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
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
