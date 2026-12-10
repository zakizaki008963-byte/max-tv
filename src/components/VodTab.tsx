import { useEffect, useMemo, useRef, useState } from "react";
import { RefreshCw, Search, Star, X } from "lucide-react";
import type { Episode, SeriesItem, Subscription, VodItem } from "../lib/iptv";
import { fetchSeriesEpisodes, fetchXtreamSeries, fetchXtreamVod } from "../lib/iptv";
import { loadKV, saveKV } from "../lib/db";
import type { PlayTarget } from "./Player";
import { useIsTV } from "../hooks/useTV";

type Item = VodItem | SeriesItem;
const TTL = 12 * 3600 * 1000;

function useCatalog(kind: "movie" | "series", xsubs: Subscription[]) {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [tick, setTick] = useState(0);
  const key = xsubs.map((s) => s.id).join(",");

  useEffect(() => {
    let alive = true;
    (async () => {
      setItems([]); setError("");
      if (!xsubs.length) { setLoading(false); return; }
      setLoading(true);
      const all: Item[] = [];
      const failed: string[] = [];
      for (const sub of xsubs) {
        const ck = `${kind}:${sub.id}`;
        const cached = await loadKV<{ at: number; items: Item[] }>(ck).catch(() => undefined);
        let list: Item[] | undefined;
        if (cached && tick === 0 && Date.now() - cached.at < TTL) list = cached.items;
        if (!list) {
          try {
            list = kind === "movie" ? await fetchXtreamVod(sub) : await fetchXtreamSeries(sub);
            saveKV(ck, { at: Date.now(), items: list }).catch(() => {});
          } catch {
            if (cached) list = cached.items; else failed.push(sub.name);
          }
        }
        if (!alive) return;
        if (list) { all.push(...list); setItems([...all]); }
      }
      if (!alive) return;
      setLoading(false);
      if (failed.length && !all.length) setError("تعذّر تحميل القائمة من: " + failed.join("، "));
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, kind, tick]);

  return { items, loading, error, refresh: () => setTick((t) => t + 1) };
}

function Card({ title, cover, year, rating, onClick }: { title: string; cover: string; year: string; rating: string; onClick: () => void }) {
  const [bad, setBad] = useState(false);
  return (
    <button onClick={onClick} className="text-right min-w-0 rounded-xl transition duration-150 focus:scale-110 focus:z-10 focus:ring-4 focus:ring-[var(--accent)] hover:scale-105 relative">
      <div className="aspect-[2/3] rounded-xl overflow-hidden panel relative">
        {cover && !bad ? (
          <img src={cover} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBad(true)} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full grid place-items-center p-2 text-center font-bold text-sm accent-bg">{title}</div>
        )}
        {rating && Number(rating) > 0 && (
          <span className="absolute top-1.5 right-1.5 bg-black/70 rounded-md px-1.5 py-0.5 text-[11px] font-extrabold flex items-center gap-0.5">
            <Star size={10} className="text-[var(--accent)]" fill="currentColor" /> {rating}
          </span>
        )}
      </div>
      <div className="mt-1.5 text-sm font-bold truncate">{title}</div>
      {year && <div className="text-xs text-[var(--cream-dim)]">{year}</div>}
    </button>
  );
}

function SeriesModal({ series, sub, onClose, onPlay }: { series: SeriesItem; sub?: Subscription; onClose: () => void; onPlay: (t: PlayTarget) => void }) {
  const [eps, setEps] = useState<Episode[] | null>(null);
  const [err, setErr] = useState("");
  const [season, setSeason] = useState(1);

  useEffect(() => {
    if (!sub) { setErr("الحساب غير متوفر."); return; }
    fetchSeriesEpisodes(sub, series.seriesId)
      .then((e) => { setEps(e); if (e.length) setSeason(e[0].season); })
      .catch(() => setErr("تعذّر تحميل الحلقات."));
  }, [sub, series.seriesId]);

  const seasons = useMemo(() => Array.from(new Set((eps ?? []).map((e) => e.season))), [eps]);
  const list = useMemo(() => (eps ?? []).filter((e) => e.season === season), [eps, season]);

  const play = (i: number) => {
    const e = list[i];
    onPlay({
      url: e.url, title: `${series.name} · S${e.season}E${e.num}`, subtitle: series.name,
      playlist: list.map((x) => ({ url: x.url, name: `${series.name} · S${x.season}E${x.num} ${x.title}` })),
      index: i,
    });
  };

  return (
    <div className="fixed inset-0 z-[55] bg-black/85 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-6">
      <div className="panel w-full sm:max-w-2xl max-h-[92vh] rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden">
        <div className="flex items-start gap-3 p-4 border-b border-white/10">
          {series.cover && <img src={series.cover} alt="" referrerPolicy="no-referrer" className="w-20 rounded-lg object-cover aspect-[2/3]" />}
          <div className="flex-1 min-w-0">
            <h3 className="font-display text-xl">{series.name}</h3>
            <p className="text-xs text-[var(--cream-dim)] mt-1">{[series.year, series.group].filter(Boolean).join(" · ")}</p>
            {series.plot && <p className="text-sm text-white/75 mt-2 line-clamp-3">{series.plot}</p>}
          </div>
          <button onClick={onClose} aria-label="إغلاق" className="glass rounded-full p-2"><X size={18} /></button>
        </div>
        {err ? <p className="p-6 text-center text-[var(--cream-dim)]">{err}</p> : !eps ? (
          <p className="p-6 text-center text-[var(--cream-dim)]">جارٍ تحميل الحلقات...</p>
        ) : eps.length === 0 ? (
          <p className="p-6 text-center text-[var(--cream-dim)]">لا توجد حلقات.</p>
        ) : (
          <>
            <div className="flex gap-2 scroll-x p-3 shrink-0">
              {seasons.map((s) => (
                <button key={s} onClick={() => setSeason(s)} className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-extrabold ${season === s ? "btn-gold" : "glass"}`}>الموسم {s}</button>
              ))}
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto scroll-y px-3 pb-4 space-y-2">
              {list.map((e, i) => (
                <button key={e.id} onClick={() => play(i)} className="w-full panel rounded-xl px-4 py-3 flex items-center gap-3 text-right card-hover">
                  <span className="w-9 text-center font-display text-lg text-white/60 shrink-0">{e.num}</span>
                  <span className="flex-1 min-w-0 font-bold truncate">{e.title}</span>
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export function VodTab({ kind, subs, onPlay }: { kind: "movie" | "series"; subs: Subscription[]; onPlay: (t: PlayTarget) => void }) {
  const tv = useIsTV();
  const xsubs = useMemo(() => subs.filter((s) => s.active && s.type === "xtream" && s.server && s.username && s.password), [subs]);
  const { items, loading, error, refresh } = useCatalog(kind, xsubs);
  const [q, setQ] = useState("");
  const [group, setGroup] = useState("__all");
  const [source, setSource] = useState("__all");
  const [limit, setLimit] = useState(60);
  const [open, setOpen] = useState<SeriesItem | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const sources = useMemo(() => Array.from(new Set(items.map((i) => i.subName))), [items]);
  const pool = useMemo(() => (source === "__all" ? items : items.filter((i) => i.subName === source)), [items, source]);
  const groups = useMemo(() => {
    const m = new Map<string, number>();
    for (const i of pool) m.set(i.group, (m.get(i.group) ?? 0) + 1);
    return Array.from(m.entries());
  }, [pool]);
  const list = useMemo(() => {
    const base = group === "__all" ? pool : pool.filter((i) => i.group === group);
    const s = q.trim().toLowerCase();
    return s ? base.filter((i) => i.name.toLowerCase().includes(s)) : base;
  }, [pool, group, q]);

  useEffect(() => { setLimit(60); listRef.current?.scrollTo({ top: 0 }); }, [group, source, q]);

  if (!xsubs.length) {
    return (
      <div className="px-6 py-16 text-center text-[var(--cream-dim)]">
        <p className="font-extrabold text-lg text-white">{kind === "movie" ? "الأفلام" : "المسلسلات"} تتوفر مع حسابات Xtream</p>
        <p className="mt-2 text-sm">أضِف كود Xtream من صفحة الاشتراكات لتظهر هنا كل أفلام ومسلسلات الخادم.</p>
      </div>
    );
  }

  const catBtn = (id: string, label: string, n: number) => (
    <button key={id} onClick={() => setGroup(id)} className={tv
      ? `w-full flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-right font-bold transition ${group === id ? "btn-gold" : "glass text-white/85 hover:bg-white/15"}`
      : `shrink-0 flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-bold transition ${group === id ? "btn-gold" : "glass text-white/80 hover:bg-white/15"}`}>
      <span className={tv ? "flex-1 truncate" : ""}>{label}</span><span className="text-[11px] opacity-70">{n}</span>
    </button>
  );
  const cats = <>{catBtn("__all", "الكل", pool.length)}{groups.map(([g, n]) => catBtn(g, g, n))}</>;

  return (
    <div className={`h-full min-h-0 px-5 pb-4 flex gap-4 ${tv ? "flex-row" : "flex-col"}`}>
      {tv && <aside className="w-64 shrink-0 overflow-y-auto scroll-y flex flex-col gap-1.5 pb-2">{cats}</aside>}
      <section className="flex-1 min-w-0 min-h-0 flex flex-col">
        <div className="flex gap-2 mb-3 shrink-0">
          <div className="relative flex-1">
            <Search size={18} className="absolute right-4 top-1/2 -translate-y-1/2 text-[var(--cream-dim)]" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={kind === "movie" ? "ابحث عن فيلم..." : "ابحث عن مسلسل..."}
              className="w-full glass rounded-full py-3 pr-11 pl-4 text-white placeholder:text-[var(--cream-dim)]/70 outline-none focus:border-[var(--accent)]" />
          </div>
          <button onClick={refresh} aria-label="تحديث" className="glass rounded-full w-12 grid place-items-center shrink-0"><RefreshCw size={18} className={loading ? "animate-spin" : ""} /></button>
        </div>
        {sources.length > 1 && (
          <div className="flex gap-2 scroll-x pb-2 shrink-0">
            {["__all", ...sources].map((s) => (
              <button key={s} onClick={() => { setSource(s); setGroup("__all"); }} className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-extrabold ${source === s ? "accent-bg" : "glass text-white/70"}`}>{s === "__all" ? "كل الحسابات" : s}</button>
            ))}
          </div>
        )}
        {!tv && <div className="flex gap-2 scroll-x pb-3 shrink-0">{cats}</div>}

        {loading && <p className="text-sm text-[var(--cream-dim)] mb-2">جارٍ التحميل من الخادم... {items.length ? `(${items.length})` : ""}</p>}
        {error && <p className="text-sm text-red-300 mb-2">{error}</p>}

        {list.length === 0 && !loading ? (
          <p className="text-center py-16 text-[var(--cream-dim)] font-bold">{error ? "" : "لا توجد نتائج"}</p>
        ) : (
          <div ref={listRef} className="flex-1 min-h-0 overflow-y-auto scroll-y pb-4"
            onScroll={(e) => { const el = e.currentTarget; if (el.scrollHeight - el.scrollTop - el.clientHeight < 800) setLimit((l) => (l < list.length ? l + 60 : l)); }}>
            <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 p-2">
              {list.slice(0, limit).map((it) => (
                <Card key={it.id} title={it.name} cover={it.cover} year={it.year} rating={it.rating}
                  onClick={() => {
                    if (kind === "series") setOpen(it as SeriesItem);
                    else { const v = it as VodItem; onPlay({ url: v.url, title: v.name, subtitle: v.group, playlist: [{ url: v.url, name: v.name }], index: 0 }); }
                  }} />
              ))}
            </div>
            {limit < list.length && <button onClick={() => setLimit((l) => l + 90)} className="w-full glass rounded-xl py-3 mt-3 font-bold text-sm">عرض المزيد ({list.length - limit})</button>}
          </div>
        )}
      </section>
      {open && <SeriesModal series={open} sub={xsubs.find((s) => s.id === open.subId)} onClose={() => setOpen(null)} onPlay={onPlay} />}
    </div>
  );
}
