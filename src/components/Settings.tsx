import { useState } from "react";
import { ArrowRight, Check, GitBranch, Info, Languages, LogOut, Palette } from "lucide-react";
import { THEMES } from "../lib/iptv";

export default function Settings({
  theme, setTheme, onBack, onOpenBuild, onSwitchProfile,
}: {
  theme: string;
  setTheme: (t: string) => void;
  onBack: () => void;
  onOpenBuild: () => void;
  onSwitchProfile: () => void;
}) {
  const [tab, setTab] = useState<"appearance" | "about">("appearance");

  return (
    <div className="h-full flex flex-col">
      <header className="flex items-center gap-3 px-5 pt-5 pb-3">
        <button onClick={onBack} className="bg-white/10 hover:bg-white/20 rounded-full p-2.5 transition"><ArrowRight size={20} /></button>
        <h2 className="font-display text-4xl">الإعدادات</h2>
      </header>

      <div className="flex gap-2 px-5 mb-5">
        <button onClick={() => setTab("appearance")} className={`rounded-full px-5 py-2.5 font-extrabold flex items-center gap-2 transition ${tab === "appearance" ? "btn-gold" : "glass hover:bg-white/15"}`}>
          <Palette size={16} /> المظهر
        </button>
        <button onClick={() => setTab("about")} className={`rounded-full px-5 py-2.5 font-extrabold flex items-center gap-2 transition ${tab === "about" ? "btn-gold" : "glass hover:bg-white/15"}`}>
          <Info size={16} /> حول التطبيق
        </button>
      </div>

      <div className="flex-1 scroll-y px-5 pb-8">
        {tab === "appearance" ? (
          <>
            <h3 className="font-display text-4xl mb-1 anim-rise">المظهر</h3>
            <p className="text-[var(--cream-dim)] mb-5 anim-rise d1">اختر شكل التطبيق — يُطبَّق على كل الصفحات فورًا.</p>
            <div className="space-y-4">
              {THEMES.map((t, i) => (
                <button
                  key={t.id}
                  onClick={() => setTheme(t.id)}
                  className={`w-full panel rounded-2xl p-4 text-right card-hover anim-rise ${theme === t.id ? "ring-2 ring-[var(--accent)]" : ""}`}
                  style={{ animationDelay: `${i * 0.07}s` }}
                >
                  <div className="rounded-xl p-3 mb-3 border border-white/10" style={{ background: t.bg }}>
                    <div className="flex gap-1.5 mb-3">
                      <span className="w-8 h-5 rounded bg-white/30" />
                      <span className="w-5 h-5 rounded-full bg-white/20" />
                    </div>
                    <div className="flex gap-2">
                      <span className="w-12 h-16 rounded-md" style={{ background: "linear-gradient(160deg,#7c3aed,#4c1d95)" }} />
                      <span className="w-12 h-16 rounded-md" style={{ background: "linear-gradient(160deg,#0e7490,#164e63)" }} />
                      <span className="w-12 h-16 rounded-md" style={{ background: "linear-gradient(160deg,#b91c1c,#7f1d1d)" }} />
                    </div>
                    <div className="h-2.5 w-16 rounded-full mt-3 mr-auto" style={{ background: t.accent }} />
                  </div>
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-extrabold text-lg">{t.name}</div>
                      <div className="text-xs text-[var(--cream-dim)]">{t.desc}</div>
                    </div>
                    {theme === t.id && (
                      <span className="accent-bg rounded-full p-2 anim-pop"><Check size={16} /></span>
                    )}
                  </div>
                </button>
              ))}
            </div>

            <div className="glass rounded-2xl p-4 mt-6 flex items-center justify-between anim-rise d4">
              <div className="flex items-center gap-3">
                <Languages size={20} className="accent-text" />
                <div>
                  <div className="font-bold">اللغة</div>
                  <div className="text-xs text-[var(--cream-dim)]">واجهة التطبيق</div>
                </div>
              </div>
              <span className="font-extrabold">العربية</span>
            </div>

            <button onClick={onSwitchProfile} className="w-full glass rounded-2xl p-4 mt-3 flex items-center justify-between hover:bg-white/10 transition anim-rise d5">
              <div className="flex items-center gap-3">
                <LogOut size={20} className="accent-text" />
                <div className="font-bold">تبديل الملف الشخصي</div>
              </div>
            </button>
          </>
        ) : (
          <>
            <h3 className="font-display text-4xl mb-4 anim-rise">حول MAX TV</h3>
            <div className="panel rounded-2xl p-5 mb-4 anim-rise d1">
              <div className="flex items-center justify-between mb-2">
                <span className="font-bold">الإصدار</span><span className="accent-text font-extrabold" dir="ltr">1.0.0</span>
              </div>
              <div className="flex items-center justify-between mb-2">
                <span className="font-bold">المشغّل</span><span className="text-[var(--cream-dim)]">HLS.js + Xtream API</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-bold">الصيغ المدعومة</span><span className="text-[var(--cream-dim)]" dir="ltr">M3U · M3U8 · TS · MP4</span>
              </div>
            </div>
            <button onClick={onOpenBuild} className="w-full btn-gold rounded-2xl p-4 flex items-center gap-3 font-extrabold anim-rise d2">
              <GitBranch size={22} />
              <span className="text-right">
                <span className="block">طريقة البناء على GitHub</span>
                <span className="block text-xs font-bold opacity-70">حوّل المشروع إلى APK حقيقي لهاتفك</span>
              </span>
            </button>
            <p className="text-center text-xs text-[var(--cream-dim)]/70 mt-6 leading-relaxed">
              MAX TV — مشغل IPTV مستقل.<br />تطوير فريق MAX Studio · ٢٠٢٦
            </p>
          </>
        )}
      </div>
    </div>
  );
}
