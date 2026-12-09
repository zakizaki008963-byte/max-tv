import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { App as CapApp } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { Bell, Clapperboard, Film, Heart, Home, MonitorPlay, Search, Settings as SettingsIcon, Tv, Trophy, X } from "lucide-react";
import Splash from "./components/Splash";
import Profiles from "./components/Profiles";
import Settings from "./components/Settings";
import Player, { type PlayTarget } from "./components/Player";
import { MaxLogo, CatAvatar, ProfileAvatar } from "./components/Logo";
import { HomeTab, ChannelsTab, type TabId } from "./components/Tabs";
import { VodTab } from "./components/VodTab";
import { SubscriptionsPage, BuildGuide } from "./components/Subscriptions";
import { load, save, store, uid } from "./lib/iptv";
import type { Channel, Profile, Subscription } from "./lib/iptv";
import { deleteChannels, loadChannels, saveChannels } from "./lib/db";
import { useIsTV, useSpatialNav } from "./hooks/useTV";
import { lastCrash } from "./lib/nativePlayer";

type Phase = "splash" | "profiles" | "app";
type Tab = TabId;
type Overlay = null | "subs" | "settings" | "build";

const NAV: { id: Tab; label: string; icon: typeof Home }[] = [
  { id: "home", label: "الرئيسية", icon: Home },
  { id: "movies", label: "أفلام", icon: Film },
  { id: "series", label: "مسلسلات", icon: Clapperboard },
  { id: "channels", label: "القنوات", icon: Tv },
  { id: "sports", label: "رياضة", icon: Trophy },
  { id: "list", label: "قائمتي", icon: Heart },
];

export default function App() {
  const [phase, setPhase] = useState<Phase>("splash");
  const [profiles, setProfiles] = useState<Profile[]>(store.profiles());
  const [activeId, setActiveId] = useState<string | null>(() => {
    const a = store.active();
    return a && store.profiles().some((p) => p.id === a) ? a : null;
  });
  const [subs, setSubsState] = useState<Subscription[]>(store.subs());
  const [favs, setFavs] = useState<string[]>(store.favs());
  const [theme, setThemeState] = useState(store.theme());
  const [tab, setTab] = useState<Tab>("home");
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [playing, setPlaying] = useState<PlayTarget | null>(null);
  const [toasts, setToasts] = useState<{ id: string; msg: string }[]>([]);
  const [bellOpen, setBellOpen] = useState(false);
  const [crash, setCrash] = useState("");
  const [autoAdd, setAutoAdd] = useState(false);
  const openSubs = (add = false) => { setAutoAdd(add); setOverlay("subs"); };

  // If the app closed unexpectedly last time, show the technical reason (helps fix it).
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    lastCrash().then((r) => { if (r?.trace) setCrash(r.trace); }).catch(() => {});
  }, []);

  const isTV = useIsTV();
  useSpatialNav(isTV && phase === "app" && !playing);

  // زر الرجوع في أندرويد (هاتف + ريموت التلفاز): يغلق المشغّل ثم النافذة ثم يعود للرئيسية ثم يخرج
  const backState = useRef({ playing, overlay, tab });
  backState.current = { playing, overlay, tab };
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const handle = CapApp.addListener("backButton", () => {
      const { playing: pl, overlay: ov, tab: tb } = backState.current;
      if (pl) setPlaying(null);
      else if (ov === "build") setOverlay("settings");
      else if (ov) setOverlay(null);
      else if (tb !== "home") setTab("home");
      else CapApp.exitApp();
    });
    return () => { handle.then((h) => h.remove()); };
  }, []);

  useEffect(() => { document.documentElement.dataset.theme = theme; store.setTheme(theme); }, [theme]);

  const toast = useCallback((msg: string) => {
    const id = uid();
    setToasts((t) => [...t, { id, msg }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);

  // Channels live in IndexedDB (lists can be huge); subscription metadata stays in localStorage.
  const persisted = useRef(new Map<string, Channel[]>());
  useEffect(() => {
    let alive = true;
    (async () => {
      const loaded = await Promise.all(
        store.subs().map(async (s) => {
          if (s.channels && s.channels.length) {            // legacy format: migrate
            persisted.current.set(s.id, s.channels);
            saveChannels(s.id, s.channels).catch(() => {});
            return s;
          }
          const ch = (await loadChannels(s.id).catch(() => undefined)) ?? [];
          persisted.current.set(s.id, ch);
          return { ...s, channels: ch };
        }),
      );
      if (!alive) return;
      setSubsState(loaded);
      store.setSubs(loaded.map((x) => ({ ...x, channels: [] })));
    })();
    return () => { alive = false; };
  }, []);

  const setSubs = (s: Subscription[]) => {
    setSubsState(s);
    store.setSubs(s.map((x) => ({ ...x, channels: [] })));
    const prev = persisted.current;
    for (const x of s) {
      if (prev.get(x.id) !== x.channels) {
        prev.set(x.id, x.channels);
        saveChannels(x.id, x.channels).catch(() => toast("تعذّر حفظ القنوات على الجهاز"));
      }
    }
    for (const id of Array.from(prev.keys())) {
      if (!s.some((x) => x.id === id)) { prev.delete(id); deleteChannels(id).catch(() => {}); }
    }
  };

  const [recents, setRecents] = useState<string[]>(() => load<string[]>("maxtv.recents", []));
  const markRecent = (id: string) => setRecents((r) => {
    const next = [id, ...r.filter((x) => x !== id)].slice(0, 40);
    save("maxtv.recents", next);
    return next;
  });
  const setFavsAll = (ids: string[]) => { setFavs(ids); store.setFavs(ids); };
  const goTab = (t: Tab) => { setTab(t); setOverlay(null); };
  const toggleFav = (id: string) => {
    setFavs((f) => {
      const next = f.includes(id) ? f.filter((x) => x !== id) : [...f, id];
      store.setFavs(next);
      toast(f.includes(id) ? "أُزيل من قائمتك" : "أُضيف إلى قائمتك");
      return next;
    });
  };

  const channels = useMemo(() => {
    return subs.filter((s) => s.active).flatMap((s) => s.channels);
  }, [subs]);
  const activeProfile = profiles.find((p) => p.id === activeId);

  return (
    <div className="h-full w-full bg-[#070604]">
      {/* إطار هاتف على الشاشات الصغيرة/المتوسطة — وملء الشاشة على التلفزيون */}
      <div className="relative w-full h-full overflow-hidden bg-black">

        {phase === "splash" && <Splash onDone={() => { if (activeId) { setPhase("app"); if (store.subs().length === 0) openSubs(true); } else setPhase("profiles"); }} />}

        {phase === "profiles" && (
          <Profiles
            profiles={profiles}
            onChange={(p) => { setProfiles(p); store.setProfiles(p); }}
            onSelect={(p) => { setActiveId(p.id); store.setActive(p.id); setPhase("app"); if (store.subs().length === 0) openSubs(true); else toast(`أهلًا ${p.name}`); }}
          />
        )}

        {phase === "app" && activeProfile && (
          <div className="app-bg relative h-full flex" data-tv={isTV}>
            {/* ====== الشريط الجانبي للتلفزيون ====== */}
            {isTV && (
              <aside className="w-60 shrink-0 bg-black/55 backdrop-blur border-l border-white/8 flex flex-col p-5">
                <button onClick={() => { setTab("home"); setOverlay(null); }} className="mb-8 self-start"><MaxLogo size={40} /></button>
                <nav className="flex flex-col gap-1.5 flex-1">
                  {NAV.map((n) => {
                    const Active = tab === n.id && !overlay;
                    const Icon = n.icon;
                    return (
                      <button
                        key={n.id}
                        onClick={() => { setTab(n.id); setOverlay(null); }}
                        className={`flex items-center gap-3 rounded-xl px-4 py-3 font-extrabold text-base transition ${Active ? "btn-gold" : "text-[var(--cream-dim)] hover:bg-white/8 hover:text-white"}`}
                      >
                        <Icon size={21} strokeWidth={Active ? 2.5 : 2} /> {n.label}
                      </button>
                    );
                  })}
                </nav>
                <div className="flex flex-col gap-2 pt-4 border-t border-white/10">
                  <button onClick={() => openSubs()} className={`flex items-center gap-3 rounded-xl px-4 py-3 font-bold transition ${overlay === "subs" ? "btn-gold" : "text-[var(--cream-dim)] hover:bg-white/8 hover:text-white"}`}>
                    <MonitorPlay size={20} /> الاشتراكات
                  </button>
                  <button onClick={() => setOverlay("settings")} className={`flex items-center gap-3 rounded-xl px-4 py-3 font-bold transition ${overlay === "settings" ? "btn-gold" : "text-[var(--cream-dim)] hover:bg-white/8 hover:text-white"}`}>
                    <SettingsIcon size={20} /> الإعدادات
                  </button>
                  <button onClick={() => setPhase("profiles")} className="flex items-center gap-3 rounded-xl px-4 py-2.5 hover:bg-white/8 transition">
                    <span className="rounded-[26%] overflow-hidden ring-2 ring-white/20">
                      {activeProfile.id === "demo" ? <CatAvatar size={34} /> : <ProfileAvatar hue={activeProfile.hue} size={34} label={activeProfile.name} />}
                    </span>
                    <span className="font-bold text-sm truncate">{activeProfile.name}</span>
                  </button>
                </div>
              </aside>
            )}

            <div className="flex-1 min-w-0 flex flex-col">
              {/* top bar */}
              <header className="flex items-center gap-2 px-4 pt-4 pb-2 shrink-0">
                <button onClick={() => { setTab("home"); setOverlay(null); }} className="shrink-0 lg:hidden"><MaxLogo size={34} /></button>
                {isTV && !overlay && (
                  <h1 className="font-display text-2xl text-[var(--cream)]/90">{NAV.find((n) => n.id === tab)?.label}</h1>
                )}
                <div className="flex-1" />
                {isTV && (
                  <span className="hidden lg:flex items-center gap-1.5 text-xs font-bold text-[var(--cream-dim)] glass rounded-full px-3 py-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--live)] live-dot" /> وضع التلفزيون · تنقّل بالأسهم
                  </span>
                )}
                <TopBtn onClick={() => openSubs()} label="الاشتراكات والحسابات"><MonitorPlay size={19} /></TopBtn>
                <TopBtn onClick={() => { setTab("channels"); setOverlay(null); }} label="بحث"><Search size={19} /></TopBtn>
                <div className="relative">
                  <TopBtn onClick={() => setBellOpen((v) => !v)} label="الإشعارات"><Bell size={19} /></TopBtn>
                  {bellOpen && (
                    <div className="absolute left-0 top-12 w-64 panel rounded-2xl p-3 z-30 anim-pop shadow-2xl">
                      <div className="flex items-center justify-between mb-2 px-1">
                        <span className="font-extrabold text-sm">الإشعارات</span>
                        <button onClick={() => setBellOpen(false)}><X size={14} className="text-white/60" /></button>
                      </div>
                      {[
                        subs.length === 0
                          ? { t: "أضِف كود Xtream", d: "ادخل الكود وستظهر القنوات والأفلام والمسلسلات مباشرة." }
                          : { t: "حساباتك جاهزة", d: `${channels.length} قناة متاحة الآن.` },
                      ].map((n, i) => (
                        <button key={i} onClick={() => { setBellOpen(false); openSubs(); }} className="w-full text-right rounded-xl p-2.5 hover:bg-white/5 transition">
                          <div className="text-sm font-bold flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full accent-bg" /> {n.t}</div>
                          <div className="text-xs text-[var(--cream-dim)] mt-0.5">{n.d}</div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <TopBtn onClick={() => setOverlay("settings")} label="الإعدادات"><SettingsIcon size={19} /></TopBtn>
                <button onClick={() => setPhase("profiles")} className="rounded-[26%] overflow-hidden ring-2 ring-white/20 hover:ring-[var(--accent)] transition shrink-0">
                  {activeProfile.id === "demo" ? <CatAvatar size={38} /> : <ProfileAvatar hue={activeProfile.hue} size={38} label={activeProfile.name} />}
                </button>
              </header>

              {/* content */}
              <main className="flex-1 scroll-y relative min-h-0">
                {overlay === "subs" ? (
                  <SubscriptionsPage autoAdd={autoAdd} subs={subs} setSubs={setSubs} toast={toast} onBack={() => { setAutoAdd(false); setOverlay(null); }} />
                ) : overlay === "settings" ? (
                  <Settings
                    theme={theme}
                    setTheme={(t) => { setThemeState(t); toast("تم تغيير المظهر"); }}
                    onBack={() => setOverlay(null)}
                    onOpenBuild={() => setOverlay("build")}
                    onSwitchProfile={() => { setOverlay(null); setPhase("profiles"); }}
                  />
                ) : (
                  <>
                    {tab === "home" && <HomeTab name={activeProfile.name} channels={channels} subs={subs} favs={favs} recents={recents} onGo={goTab} onAdd={() => openSubs(true)} onWatch={markRecent} onSetFavs={setFavsAll} onPlay={setPlaying} />}
                    {tab === "movies" && <VodTab kind="movie" subs={subs} onPlay={setPlaying} />}
                    {tab === "series" && <VodTab kind="series" subs={subs} onPlay={setPlaying} />}
                    {tab === "channels" && <ChannelsTab channels={channels} favs={favs} onFav={toggleFav} recents={recents} onWatch={markRecent} onSetFavs={setFavsAll} onPlay={setPlaying} />}
                    {tab === "sports" && <ChannelsTab sports channels={channels} favs={favs} onFav={toggleFav} recents={recents} onWatch={markRecent} onSetFavs={setFavsAll} onPlay={setPlaying} />}
                    {tab === "list" && <ChannelsTab initialGroup="__fav" channels={channels} favs={favs} onFav={toggleFav} recents={recents} onWatch={markRecent} onSetFavs={setFavsAll} onPlay={setPlaying} />}
                  </>
                )}
              </main>

              {/* bottom nav — للهاتف فقط */}
              {!overlay && (
                <nav className="lg:hidden shrink-0 bg-black/85 backdrop-blur border-t border-white/5 flex">
                  {NAV.map((n) => {
                    const Active = tab === n.id;
                    const Icon = n.icon;
                    return (
                      <button key={n.id} onClick={() => setTab(n.id)} className="flex-1 py-2.5 flex flex-col items-center gap-1 transition group">
                        <span className={`rounded-full px-4 py-1 transition ${Active ? "accent-bg" : "group-hover:bg-white/10"}`}>
                          <Icon size={19} strokeWidth={Active ? 2.4 : 2} />
                        </span>
                        <span className={`text-[11px] font-bold ${Active ? "text-[var(--accent)]" : "text-[var(--cream-dim)]"}`}>{n.label}</span>
                      </button>
                    );
                  })}
                </nav>
              )}

              {!overlay && tab === "home" && subs.length === 0 && (
                <button onClick={() => openSubs(true)} className="absolute bottom-20 left-4 lg:bottom-8 btn-gold rounded-full px-4 py-3 font-extrabold text-sm shadow-2xl flex items-center gap-2 anim-rise d5 hover:scale-105 transition">
                  <Tv size={16} /> أضِف اشتراكك
                </button>
              )}
            </div>
          </div>
        )}

        {/* overlays */}
        {overlay === "build" && <BuildGuide onClose={() => setOverlay("settings")} />}
        {playing && <Player target={playing} onClose={() => setPlaying(null)} />}

        {crash && (
          <div className="fixed inset-0 z-[90] bg-black/95 p-5 flex flex-col">
            <h3 className="font-extrabold text-lg mb-2">توقّف التطبيق في المرة السابقة</h3>
            <p className="text-sm text-[var(--cream-dim)] mb-3">صوّر هذه الشاشة وأرسلها للمطوّر لإصلاح المشكلة.</p>
            <pre dir="ltr" className="flex-1 overflow-auto text-[11px] leading-snug text-left bg-white/5 rounded-xl p-3 whitespace-pre-wrap break-all select-text">{crash}</pre>
            <button onClick={() => setCrash("")} className="btn-gold rounded-xl py-3 font-extrabold mt-3">إغلاق</button>
          </div>
        )}

        {/* toasts */}
        <div className="absolute top-4 inset-x-0 z-[60] flex flex-col items-center gap-2 pointer-events-none px-6">
          {toasts.map((t) => (
            <div key={t.id} className="toast-in panel rounded-full px-5 py-2.5 text-sm font-bold shadow-2xl border-[var(--accent)]/40 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full accent-bg" /> {t.msg}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function TopBtn({ children, onClick, label }: { children: ReactNode; onClick: () => void; label: string }) {
  return (
    <button onClick={onClick} aria-label={label} className="w-10 h-10 rounded-full bg-white/8 hover:bg-white/15 grid place-items-center text-white/85 transition shrink-0">
      {children}
    </button>
  );
}
