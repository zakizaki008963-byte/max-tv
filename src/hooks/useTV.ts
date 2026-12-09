import { useEffect, useState } from "react";

// شاشات التلفزيون: عرض كبير أفقي أو أجهزة بلا مؤشر لمس
const mq =
  typeof window !== "undefined"
    ? window.matchMedia("(min-width: 1100px) and (orientation: landscape), (pointer: none) and (min-width: 900px)")
    : null;

// أندرويد TV يُبلغ غالبًا عن عرض CSS صغير (960px) بسبب كثافة الشاشة، فلا نعتمد على العرض وحده
function looksLikeTVDevice() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  if (/Android.*(TV|AFT|BRAVIA|SHIELD|MIBOX|Chromecast|AndroidTV)|SmartTV|GoogleTV/i.test(ua)) return true;
  const noTouch = navigator.maxTouchPoints === 0;
  const noPointer = typeof window !== "undefined" && window.matchMedia("(pointer: none), (any-pointer: none)").matches;
  return /Android/i.test(ua) && (noTouch || noPointer);
}

export function useIsTV() {
  const [tv, setTv] = useState((mq?.matches ?? false) || looksLikeTVDevice());
  useEffect(() => {
    const fn = (e: MediaQueryListEvent) => setTv(e.matches || looksLikeTVDevice());
    mq?.addEventListener("change", fn);
    return () => mq?.removeEventListener("change", fn);
  }, []);
  return tv;
}

const FOCUSABLE =
  'button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])';

/** تنقّل مكاني بأسهم جهاز التحكم (D-pad) لتلفزيون أندرويد والحاسوب */
export function useSpatialNav(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;

    const handler = (e: KeyboardEvent) => {
      const dir: "r" | "l" | "d" | "u" | null =
        e.key === "ArrowRight" ? "r" : e.key === "ArrowLeft" ? "l" : e.key === "ArrowDown" ? "d" : e.key === "ArrowUp" ? "u" : null;
      if (!dir) return;

      const els = Array.from(document.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (el) => el.offsetParent !== null && el.getBoundingClientRect().width > 0
      );
      const cur = document.activeElement as HTMLElement | null;
      if (!cur || !els.includes(cur)) {
        els[0]?.focus();
        e.preventDefault();
        return;
      }

      const r = cur.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      let best: HTMLElement | null = null;
      let bestScore = Infinity;

      for (const el of els) {
        if (el === cur) continue;
        const b = el.getBoundingClientRect();
        const dx = b.left + b.width / 2 - cx;
        const dy = b.top + b.height / 2 - cy;
        const primary = dir === "r" ? dx : dir === "l" ? -dx : dir === "d" ? dy : -dy;
        if (primary <= 4) continue;
        const cross = dir === "r" || dir === "l" ? Math.abs(dy) : Math.abs(dx);
        const score = primary + cross * 2.4;
        if (score < bestScore) {
          bestScore = score;
          best = el;
        }
      }
      if (best) {
        best.focus();
        best.scrollIntoView({ block: "nearest", behavior: "smooth" });
        e.preventDefault();
      }
    };

    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [enabled]);
}
