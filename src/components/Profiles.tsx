import { useState } from "react";
import { Check, Pencil, Plus, Trash2, Users } from "lucide-react";
import { CatAvatar, MaxLogo, ProfileAvatar } from "./Logo";
import type { Profile } from "../lib/iptv";
import { uid } from "../lib/iptv";

const HUES = [8, 210, 145, 275, 330, 45, 190, 95];

export default function Profiles({
  profiles,
  onChange,
  onSelect,
}: {
  profiles: Profile[];
  onChange: (p: Profile[]) => void;
  onSelect: (p: Profile) => void;
}) {
  const [managing, setManaging] = useState(false);
  const [adding, setAdding] = useState(profiles.length === 0);
  const [name, setName] = useState("");
  const [hue, setHue] = useState(HUES[1]);
  const [editing, setEditing] = useState<string | null>(null);
  const [editName, setEditName] = useState("");

  const addProfile = () => {
    if (!name.trim()) return;
    const np = { id: uid(), name: name.trim(), hue };
    onChange([...profiles, np]);
    setName(""); setAdding(false);
    if (profiles.length === 0) onSelect(np);
  };

  return (
    <div className="app-bg relative h-full w-full overflow-hidden flex flex-col">
      <header className="flex items-center justify-between px-6 pt-7">
        <MaxLogo size={40} />
        <button className="glass rounded-full px-5 py-2.5 font-bold text-white/90 hover:bg-white/15 transition" dir="ltr">
          English
        </button>
      </header>

      <main className="flex-1 scroll-y px-6 pb-8">
        <h1 className="font-display text-5xl text-center text-[var(--cream)] mt-14 mb-12 anim-rise" style={{ textShadow: "0 3px 18px rgba(0,0,0,0.35)" }}>
          من يشاهد الآن؟
        </h1>

        <div className="flex flex-wrap justify-center gap-8 max-w-xl mx-auto">
          {profiles.map((p, i) => (
            <div key={p.id} className={`flex flex-col items-center gap-3 anim-rise d${Math.min(i + 1, 6)}`}>
              <button
                onClick={() => (managing ? undefined : onSelect(p))}
                className="group relative card-hover"
              >
                <div className="rounded-[24%] ring-0 group-hover:ring-4 ring-[var(--accent)] transition-all overflow-hidden" style={{ boxShadow: "0 12px 30px -12px rgba(0,0,0,0.7)" }}>
                  {p.id === "demo" ? <CatAvatar size={116} /> : <ProfileAvatar hue={p.hue} size={116} label={p.name} />}
                </div>
                {managing && (
                  <button
                    onClick={() => onChange(profiles.filter((x) => x.id !== p.id))}
                    className="absolute -top-2 -left-2 bg-[var(--live)] text-white rounded-full p-2 shadow-lg hover:scale-110 transition"
                    aria-label="حذف"
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </button>

              {editing === p.id ? (
                <div className="flex items-center gap-1">
                  <input
                    autoFocus
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="bg-black/40 border border-white/20 rounded-lg px-2 py-1 text-sm w-24 text-center"
                  />
                  <button
                    onClick={() => {
                      onChange(profiles.map((x) => (x.id === p.id ? { ...x, name: editName.trim() || x.name } : x)));
                      setEditing(null);
                    }}
                    className="accent-bg rounded-lg p-1.5"
                  >
                    <Check size={14} />
                  </button>
                </div>
              ) : (
                <span className="text-lg font-bold text-[var(--cream)]/90 flex items-center gap-1.5">
                  {managing && (
                    <button onClick={() => { setEditing(p.id); setEditName(p.name); }} className="text-[var(--accent)] hover:scale-110 transition">
                      <Pencil size={14} />
                    </button>
                  )}
                  {p.name}
                </span>
              )}
            </div>
          ))}

          {!managing && (
            <div className="flex flex-col items-center gap-3 anim-rise d3">
              <button
                onClick={() => { setAdding((v) => !v); setManaging(false); }}
                className="w-[116px] h-[116px] rounded-[24%] border-2 border-dashed border-white/40 grid place-items-center text-white/60 hover:border-[var(--accent)] hover:text-[var(--accent)] hover:scale-105 transition-all"
              >
                <Plus size={40} strokeWidth={1.5} />
              </button>
              <span className="text-lg font-bold text-[var(--cream)]/70">إضافة</span>
            </div>
          )}
        </div>

        {adding && !managing && (
          <div className="max-w-sm mx-auto mt-8 panel rounded-2xl p-5 anim-pop">
            <label className="block text-sm font-bold text-[var(--cream-dim)] mb-2">اسم الملف الشخصي</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addProfile()}
              placeholder="مثال: العائلة"
              className="w-full bg-black/40 border border-white/15 rounded-xl px-4 py-3 text-white focus:border-[var(--accent)] outline-none"
            />
            <label className="block text-sm font-bold text-[var(--cream-dim)] mt-4 mb-2">لون الصورة</label>
            <div className="flex gap-2 flex-wrap">
              {HUES.map((h) => (
                <button
                  key={h}
                  onClick={() => setHue(h)}
                  className={`w-8 h-8 rounded-full transition ${hue === h ? "ring-2 ring-white scale-110" : "opacity-70 hover:opacity-100"}`}
                  style={{ background: `linear-gradient(140deg, hsl(${h} 70% 55%), hsl(${(h + 40) % 360} 75% 32%))` }}
                />
              ))}
            </div>
            <button onClick={addProfile} disabled={!name.trim()} className="btn-gold w-full mt-5 rounded-xl py-3 font-extrabold disabled:opacity-40">
              إنشاء الملف
            </button>
          </div>
        )}

        <div className="text-center mt-10 anim-rise d4">
          <button
            onClick={() => { setManaging((v) => !v); setAdding(false); }}
            className={`rounded-full px-7 py-3.5 font-extrabold inline-flex items-center gap-2 transition ${managing ? "btn-gold" : "glass text-[var(--cream)] hover:bg-white/15"}`}
          >
            {managing ? <Check size={18} /> : <Pencil size={18} />}
            {managing ? "تم — حفظ التغييرات" : "إدارة الملفات الشخصية"}
          </button>
          {profiles.length > 0 && (
            <p className="mt-3 text-xs text-[var(--cream-dim)]/70 inline-flex items-center gap-1">
              <Users size={13} /> {profiles.length} ملف شخصي على هذا الجهاز
            </p>
          )}
        </div>
      </main>

      <footer className="pb-6 text-center text-[var(--cream-dim)]/70 text-sm">الإصدار 1.0.0</footer>
    </div>
  );
}
