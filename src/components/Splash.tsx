import { useEffect } from "react";
import { MaxBadge } from "./Logo";

export default function Splash({ onDone }: { onDone: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDone, 3100);
    return () => clearTimeout(t);
  }, [onDone]);

  return (
    <div className="app-bg relative h-full w-full overflow-hidden grid place-items-center">
      {/* ambient rings */}
      <div className="absolute inset-0 grid place-items-center pointer-events-none">
        <div className="absolute w-[520px] h-[520px] rounded-full border border-[var(--accent)]/15 animate-[spin-slow_14s_linear_infinite]" style={{ borderStyle: "dashed" }} />
        <div className="absolute w-[360px] h-[360px] rounded-full border border-white/10" />
        <div className="absolute w-[640px] h-[640px] rounded-full" style={{ background: "radial-gradient(circle, color-mix(in srgb, var(--accent) 18%, transparent), transparent 60%)" }} />
      </div>

      <div className="relative flex flex-col items-center gap-6">
        <div className="anim-pop shine-wrap rounded-[26%] p-1" style={{ animationDuration: "0.8s" }}>
          <div className="rounded-[24%]" style={{ filter: "drop-shadow(0 18px 45px color-mix(in srgb, var(--accent) 45%, transparent))" }}>
            <MaxBadge size={148} />
          </div>
        </div>

        <div className="text-center anim-rise d3">
          <div className="font-display text-6xl leading-none text-white tracking-wide" dir="ltr">
            MAX<span className="accent-text"> TV</span>
          </div>
          <div className="mt-2 text-sm tracking-[0.5em] text-[var(--cream-dim)] font-bold" dir="ltr">
            — STREAM —
          </div>
        </div>

        {/* equalizer */}
        <div className="flex items-end gap-1.5 h-8 anim-rise d4">
          <span className="eq-bar" /><span className="eq-bar" /><span className="eq-bar" />
          <span className="eq-bar" style={{ animationDelay: "0.2s" }} />
          <span className="eq-bar" style={{ animationDelay: "0.35s" }} />
        </div>

        <div className="w-52 h-1.5 rounded-full bg-white/10 overflow-hidden anim-rise d5">
          <div className="h-full rounded-full accent-bg" style={{ animation: "loadbar 2.6s ease forwards" }} />
        </div>
        <style>{`@keyframes loadbar{from{width:0}to{width:100%}}`}</style>
      </div>

      <div className="absolute bottom-8 inset-x-0 text-center text-[var(--cream-dim)]/80 text-sm anim-rise d6">
        الإصدار 1.0.0 · MAX TV
      </div>
    </div>
  );
}
