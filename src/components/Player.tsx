import { useEffect, useRef, useState } from "react";
import Hls from "hls.js";
import { hasNativePlayer, playNative, type NativePlayArgs, type NativePlayResult } from "../lib/nativePlayer";
import type { Channel } from "../lib/iptv";
import { ArrowRight, Maximize, Pause, Play, Volume2, VolumeX, WifiOff } from "lucide-react";

export interface PlayTarget {
  url: string;
  title: string;
  subtitle?: string;
  live?: boolean;
  /** episodes / movie list (VOD mode) */
  playlist?: { url: string; name: string }[];
  /** live channels with the in-player channel list */
  channels?: Channel[];
  index?: number;
  group?: string;
  favs?: string[];
  onResult?: (r: NativePlayResult) => void;
}

function buildArgs(t: PlayTarget): NativePlayArgs {
  if (t.channels?.length) {
    const ch = t.channels;
    return {
      live: true, index: t.index ?? 0, group: t.group ?? "__all", favs: t.favs ?? [],
      ids: ch.map((c) => c.id), names: ch.map((c) => c.name), urls: ch.map((c) => c.url),
      groups: ch.map((c) => c.group), nums: ch.map((c, i) => c.num ?? i + 1),
    };
  }
  const list = t.playlist?.length ? t.playlist : [{ url: t.url, name: t.title }];
  return {
    live: !!t.live && !t.playlist, index: t.index ?? 0, group: "__all", favs: t.favs ?? [],
    ids: list.map((_, i) => "p" + i), names: list.map((x) => x.name), urls: list.map((x) => x.url),
    groups: list.map(() => t.subtitle ?? ""), nums: list.map((_, i) => i + 1),
  };
}

export default function Player({ target, onClose }: { target: PlayTarget; onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showUi, setShowUi] = useState(true);
  const hideTimer = useRef<number>(0);

  const isHls = /\.m3u8($|\?)/i.test(target.url);

  const native = hasNativePlayer();
  const launched = useRef(false);

  // Inside the Android app: hand playback to the native ExoPlayer screen (HLS / TS / http, no CORS).
  useEffect(() => {
    if (!native || launched.current) return;
    launched.current = true;
    playNative(buildArgs(target))
      .then((r) => { target.onResult?.(r ?? {}); onClose(); })
      .catch(() => { setLoading(false); setError("تعذّر فتح المشغّل الأصلي."); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Browser fallback (demo / preview): hls.js first, then the browser's own HLS support.
  useEffect(() => {
    if (native) return;
    const video = videoRef.current;
    if (!video) return;
    setError(""); setLoading(true);
    let hls: Hls | null = null;

    const onPlaying = () => { setLoading(false); setPlaying(true); };
    const onWaiting = () => setLoading(true);
    const fail = (msg: string) => { setLoading(false); setError(msg); };
    const onErr = () => fail("تعذّر تشغيل هذا البث. تحقّق من اتصالك أو من صلاحية الرابط.");
    video.addEventListener("playing", onPlaying);
    video.addEventListener("waiting", onWaiting);
    video.addEventListener("error", onErr);

    const nativeHlsOk = !!video.canPlayType("application/vnd.apple.mpegurl");
    if (isHls && Hls.isSupported()) {
      hls = new Hls({ enableWorker: true, lowLatencyMode: true });
      hls.loadSource(target.url);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => video.play().catch(() => {}));
      hls.on(Hls.Events.ERROR, (_e, data) => {
        if (!data.fatal) return;
        if (nativeHlsOk) {
          hls?.destroy(); hls = null;
          video.src = target.url;
          video.play().catch(() => {});
        } else {
          fail(data.type === Hls.ErrorTypes.NETWORK_ERROR ? "خطأ في الشبكة — البث غير متاح أو يمنع المتصفح الاتصال (CORS)." : "خطأ في فك ترميز البث.");
        }
      });
    } else {
      video.src = target.url;
      video.play().catch(() => {});
    }

    return () => {
      video.removeEventListener("playing", onPlaying);
      video.removeEventListener("waiting", onWaiting);
      video.removeEventListener("error", onErr);
      hls?.destroy();
      video.pause();
      video.removeAttribute("src");
      video.load();
    };
  }, [target.url, isHls, native]);

  const poke = () => {
    setShowUi(true);
    window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => setShowUi(false), 3500);
  };
  useEffect(() => { poke(); return () => window.clearTimeout(hideTimer.current); }, []);

  // أزرار جهاز تحكم التلفزيون: رجوع / تشغيل-إيقاف / كتم
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "Backspace" || e.key === "GoBack") { e.preventDefault(); onClose(); }
      else if (e.key === "Enter" && (e.target as HTMLElement)?.tagName !== "BUTTON") togglePlay();
      else if (e.key === "m" || e.key === "M") setMuted((m) => !m);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const togglePlay = () => {
    const v = videoRef.current; if (!v) return;
    if (v.paused) v.play().catch(() => {}); else v.pause();
    setPlaying(!v.paused);
  };

  return (
    <div className="absolute inset-0 z-50 bg-black" onMouseMove={poke} onTouchStart={poke}>
      <video ref={videoRef} className="w-full h-full object-contain" playsInline muted={muted} onClick={togglePlay} />

      {/* top bar */}
      <div className={`absolute top-0 inset-x-0 p-4 bg-gradient-to-b from-black/85 to-transparent transition-opacity duration-300 ${showUi ? "opacity-100" : "opacity-0"}`}>
        <div className="flex items-center gap-3">
          <button onClick={onClose} className="bg-white/10 hover:bg-white/20 rounded-full p-2.5 transition" aria-label="رجوع">
            <ArrowRight size={22} />
          </button>
          <div className="flex-1 min-w-0">
            <div className="font-extrabold text-lg truncate">{target.title}</div>
            {target.subtitle && <div className="text-xs text-white/60 truncate">{target.subtitle}</div>}
          </div>
          {target.live && (
            <span className="bg-[var(--live)] text-white text-xs font-extrabold px-3 py-1.5 rounded-full flex items-center gap-1.5">
              <span className="w-2 h-2 bg-white rounded-full live-dot" /> مباشر
            </span>
          )}
        </div>
      </div>

      {/* center state */}
      {loading && !error && (
        <div className="absolute inset-0 grid place-items-center pointer-events-none">
          <div className="w-14 h-14 rounded-full border-4 border-white/20 border-t-[var(--accent)] spin-slow" />
        </div>
      )}
      {error && (
        <div className="absolute inset-0 grid place-items-center bg-black/70 p-6">
          <div className="panel rounded-2xl p-6 max-w-sm text-center anim-pop">
            <WifiOff className="mx-auto text-[var(--accent)] mb-3" size={36} />
            <p className="font-bold leading-relaxed">{error}</p>
            <button onClick={onClose} className="btn-gold rounded-xl px-6 py-2.5 font-extrabold mt-5">رجوع</button>
          </div>
        </div>
      )}

      {/* bottom controls */}
      <div className={`absolute bottom-0 inset-x-0 p-5 bg-gradient-to-t from-black/90 to-transparent transition-opacity duration-300 ${showUi ? "opacity-100" : "opacity-0"}`}>
        <div className="flex items-center justify-center gap-6">
          <button onClick={() => setMuted((m) => !m)} className="bg-white/10 hover:bg-white/20 rounded-full p-3 transition">
            {muted ? <VolumeX size={20} /> : <Volume2 size={20} />}
          </button>
          <button onClick={togglePlay} className="btn-gold rounded-full p-5 hover:scale-105 transition">
            {playing ? <Pause size={26} fill="currentColor" /> : <Play size={26} fill="currentColor" />}
          </button>
          <button
            onClick={() => {
              const el = document.documentElement;
              if (document.fullscreenElement) document.exitFullscreen();
              else el.requestFullscreen?.();
            }}
            className="bg-white/10 hover:bg-white/20 rounded-full p-3 transition"
          >
            <Maximize size={20} />
          </button>
        </div>
      </div>
    </div>
  );
}
