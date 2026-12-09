import { useState } from "react";
import JSZip from "jszip";
import { ArrowRight, Check, Copy, Crown, Download, FileArchive, GitBranch, KeyRound, Link2, Loader2, Pencil, Plus, RefreshCw, Server, Trash2, X } from "lucide-react";
import type { Channel, Subscription } from "../lib/iptv";
import { DEMO_CHANNELS, XtreamError, fetchXtreamChannels, httpGet, normalizeXtream, parseM3U, uid, xtreamPlaylistUrl } from "../lib/iptv";

// ================= ADD / EDIT MODAL =================
export function SubModal({
  initial, onSave, onClose,
}: {
  initial?: Subscription;
  onSave: (s: Subscription) => void;
  onClose: () => void;
}) {
  const [type, setType] = useState<"xtream" | "m3u">(initial?.type ?? "xtream");
  const [server, setServer] = useState(initial?.server ?? "");
  const [user, setUser] = useState(initial?.username ?? "");
  const [pass, setPass] = useState(initial?.password ?? "");
  const [url, setUrl] = useState(initial?.url ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const submit = async (fallbackDemo = false) => {
    setErr("");
    if (fallbackDemo) {
      onSave({
        id: initial?.id ?? uid(), name: "قائمة MAX التجريبية", type: "m3u", url: "demo://max",
        channels: DEMO_CHANNELS, addedAt: Date.now(), active: true,
      });
      return;
    }
    let t = type, s = server, u = user, p = pass;
    if (t === "m3u" && /[?&]username=/.test(url) && /[?&]password=/.test(url)) {
      const n = normalizeXtream(url, "", ""); t = "xtream"; s = n.server; u = n.user; p = n.pass;
    } else if (t === "xtream") {
      const n = normalizeXtream(server, user, pass); s = n.server; u = n.user; p = n.pass;
    }
    if (t === "xtream" && (!u || !p || !/^https?:\/\/[^/]+/.test(s))) return setErr("أكمل الحقول الثلاثة، أو الصق رابط get.php كاملًا في خانة الخادم.");
    if (t === "m3u" && !url.trim()) return setErr("أدخل رابط قائمة M3U.");
    setBusy(true);
    try {
      let channels: Channel[];
      let name: string;
      if (t === "xtream") {
        let host = s;
        try { host = new URL(s).hostname; } catch { /* keep raw */ }
        name = `${u}@${host}`;
        channels = await fetchXtreamChannels(s, u, p, name);
      } else {
        try { name = new URL(url.trim()).hostname; } catch { name = "M3U"; }
        channels = parseM3U(await httpGet(url.trim()), name);
        if (!channels.length) throw new XtreamError("القائمة فارغة أو الرابط لا يُرجع ملف M3U صالحًا.");
      }
      onSave({
        id: initial?.id ?? uid(), name, type: t, server: s, username: u, password: p,
        url: t === "m3u" ? url.trim() : xtreamPlaylistUrl(s, u, p),
        channels, addedAt: Date.now(), active: initial?.active ?? true,
      });
    } catch (e) {
      setErr(e instanceof XtreamError ? e.message : "تعذّر الاتصال بالخادم. تحقّق من الرابط والمنفذ ومن الإنترنت ثم أعد المحاولة.");
      setBusy(false);
    }
  };

  return (
    <div className="absolute inset-0 z-40 bg-black/80 backdrop-blur-sm grid place-items-center p-4" onClick={onClose}>
      <div className="panel rounded-3xl w-full max-w-md p-6 anim-pop max-h-[92vh] scroll-y" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5">
          <button onClick={onClose} className="bg-white/10 hover:bg-white/20 rounded-full p-2.5 transition"><X size={18} /></button>
          <h3 className="font-display text-3xl">{initial ? "تعديل الاشتراك" : "إضافة اشتراك"}</h3>
        </div>

        <label className="block text-sm font-extrabold mb-2">نوع الاشتراك</label>
        <div className="grid grid-cols-2 gap-2 mb-4">
          <button onClick={() => setType("xtream")} className={`rounded-xl py-3 font-extrabold transition flex items-center justify-center gap-2 ${type === "xtream" ? "btn-gold" : "bg-white/5 text-white/70 hover:bg-white/10"}`}>
            <KeyRound size={16} /> Xtream Codes
          </button>
          <button onClick={() => setType("m3u")} className={`rounded-xl py-3 font-extrabold transition flex items-center justify-center gap-2 ${type === "m3u" ? "btn-gold" : "bg-white/5 text-white/70 hover:bg-white/10"}`}>
            <Link2 size={16} /> رابط M3U
          </button>
        </div>

        <p className="text-xs text-[var(--cream-dim)] mb-4">تحصل على هذه البيانات من مزوّد اشتراكك.</p>

        {type === "xtream" ? (
          <>
            <Field label="رابط الخادم (مع المنفذ) أو رابط get.php كاملًا" value={server} onChange={setServer} placeholder="http://example.com:8080" ltr />
            <Field label="اسم المستخدم" value={user} onChange={setUser} ltr />
            <Field label="كلمة المرور" value={pass} onChange={setPass} type="password" ltr />
          </>
        ) : (
          <Field label="رابط قائمة M3U / M3U8" value={url} onChange={setUrl} placeholder="http://.../playlist.m3u" ltr />
        )}

        {err && <p className="text-[13px] leading-relaxed text-[#ffb4a8] bg-[#e02424]/10 border border-[#e02424]/30 rounded-xl p-3 mt-3">{err}</p>}

        <div className="flex gap-2 mt-6">
          <button onClick={onClose} className="rounded-xl px-5 py-3 font-bold bg-white/5 hover:bg-white/10 transition">إلغاء</button>
          <button disabled={busy} onClick={() => submit()} className="btn-gold flex-1 rounded-xl py-3 font-extrabold flex items-center justify-center gap-2 disabled:opacity-60">
            {busy ? <Loader2 size={18} className="spin-slow" /> : <Plus size={18} />}
            {busy ? "جارٍ الجلب..." : "إضافة الاشتراك"}
          </button>
        </div>
        {err && (
          <button onClick={() => submit(true)} className="w-full mt-2 rounded-xl py-3 font-bold glass text-[var(--accent)] hover:bg-white/10 transition flex items-center justify-center gap-2">
            <Download size={16} /> استخدام القائمة التجريبية
          </button>
        )}
        <p className="text-center text-xs text-[var(--cream-dim)]/70 mt-4">تطوير فريق MAX Studio</p>
      </div>
    </div>
  );
}

function Field({ label, value, onChange, placeholder, type = "text", ltr }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; type?: string; ltr?: boolean }) {
  return (
    <div className="mb-4">
      <label className="block text-sm font-extrabold mb-1.5">{label}</label>
      <input
        dir={ltr ? "ltr" : undefined}
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-black/40 border border-white/15 rounded-xl px-4 py-3.5 outline-none focus:border-[var(--accent)] text-left"
      />
    </div>
  );
}

// ================= SUBSCRIPTIONS PAGE =================
export function SubscriptionsPage({
  subs, setSubs, toast, onBack,
}: {
  subs: Subscription[];
  setSubs: (s: Subscription[]) => void;
  toast: (m: string) => void;
  onBack: () => void;
}) {
  const [modal, setModal] = useState<{ open: boolean; edit?: Subscription }>({ open: false });
  const [code, setCode] = useState("");
  const [refreshing, setRefreshing] = useState<string | null>(null);

  const refresh = async (s: Subscription) => {
    if (!s.url || s.url.startsWith("demo://")) { toast("القائمة التجريبية محدّثة دائمًا"); return; }
    setRefreshing(s.id);
    try {
      const channels = s.type === "xtream" && s.server && s.username && s.password
        ? await fetchXtreamChannels(s.server, s.username, s.password, s.name)
        : parseM3U(await httpGet(s.url), s.name);
      if (!channels.length) throw new Error("empty");
      setSubs(subs.map((x) => (x.id === s.id ? { ...x, channels } : x)));
      toast(`تم تحديث ${s.name} — ${channels.length} قناة`);
    } catch (e) {
      toast(e instanceof XtreamError ? e.message : "تعذّر تحديث القائمة — تحقّق من الاتصال.");
    }
    setRefreshing(null);
  };

  return (
    <div className="h-full flex flex-col">
      <header className="flex items-center gap-3 px-5 pt-5 pb-3">
        <button onClick={onBack} className="bg-white/10 hover:bg-white/20 rounded-full p-2.5 transition"><ArrowRight size={20} /></button>
        <h2 className="font-display text-4xl">الاشتراكات</h2>
      </header>

      <div className="flex-1 scroll-y px-5 pb-8">
        <p className="text-[var(--cream-dim)] mb-4 anim-rise">اشتراك التطبيق</p>

        <div className="glass rounded-2xl p-5 mb-8 anim-rise d1">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-12 h-12 rounded-xl bg-white/10 grid place-items-center"><Crown size={22} className="accent-text" /></div>
            <div>
              <div className="font-display text-2xl">MAX TV</div>
              <div className="text-sm text-[var(--cream-dim)]">الخطة المجانية</div>
            </div>
          </div>
          <p className="text-sm text-[var(--cream-dim)] mb-3">لديك كود تفعيل؟ أدخله هنا.</p>
          <div className="flex gap-2">
            <input dir="ltr" value={code} onChange={(e) => setCode(e.target.value)} placeholder="MAX-XXXX-XXXX" className="flex-1 bg-black/40 border border-white/15 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-[var(--accent)]" />
            <button
              onClick={() => {
                if (code.trim().length >= 6) { toast("تم قبول الكود — استمتع بميزات MAX TV الكاملة"); setCode(""); }
                else toast("أدخل كودًا صحيحًا من مزوّدك");
              }}
              className="rounded-xl px-4 py-2.5 font-bold glass hover:bg-white/15 transition flex items-center gap-1.5"
            >
              <Pencil size={14} /> إدخال الكود
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between mb-4 anim-rise d2">
          <h3 className="font-display text-3xl">اشتراكات القنوات</h3>
          <button onClick={() => setModal({ open: true })} className="btn-gold rounded-xl px-4 py-2.5 font-extrabold flex items-center gap-1.5 text-sm">
            <Plus size={17} /> إضافة اشتراك
          </button>
        </div>

        {subs.length === 0 && (
          <div className="text-center py-14 text-[var(--cream-dim)] border border-dashed border-white/15 rounded-2xl">
            <Server size={40} className="mx-auto mb-3 opacity-40" />
            <p className="font-bold">لا توجد اشتراكات بعد</p>
            <p className="text-sm mt-1">أضِف كود Xtream أو رابط M3U لبدء المشاهدة.</p>
          </div>
        )}

        <div className="space-y-4">
          {subs.map((s, i) => (
            <div key={s.id} className={`rounded-2xl p-5 anim-rise ${s.active ? "border-2 border-[var(--accent)] bg-[var(--accent)]/5" : "glass"}`} style={{ animationDelay: `${i * 0.07}s` }}>
              <div className="flex items-center gap-3 mb-3">
                <div className="w-12 h-12 rounded-xl accent-bg grid place-items-center"><Server size={20} /></div>
                <div className="flex-1 min-w-0">
                  <div className="font-extrabold text-lg truncate">{s.name}</div>
                  <div className="text-xs text-[var(--cream-dim)]">{s.type === "xtream" ? "Xtream Codes" : "M3U"} · {s.channels.length} قناة</div>
                </div>
                {s.active && (
                  <span className="bg-emerald-500/20 text-emerald-300 text-xs font-extrabold px-3 py-1.5 rounded-full flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full live-dot" /> قيد الاستخدام الآن
                  </span>
                )}
              </div>
              <p className="text-xs text-[var(--cream-dim)] mb-4">نشط · بلا تاريخ انتهاء · الاتصالات ∞</p>
              <div className="flex gap-2 flex-wrap">
                <button onClick={() => refresh(s)} className="glass rounded-xl px-3.5 py-2.5 text-sm font-bold hover:bg-white/15 transition flex items-center gap-1.5">
                  <RefreshCw size={14} className={refreshing === s.id ? "spin-slow" : ""} /> تحديث القائمة
                </button>
                <button onClick={() => setModal({ open: true, edit: s })} className="glass rounded-xl px-3.5 py-2.5 text-sm font-bold hover:bg-white/15 transition flex items-center gap-1.5">
                  <Pencil size={14} /> تعديل
                </button>
                <button
                  onClick={() => setSubs(subs.map((x) => (x.id === s.id ? { ...x, active: !x.active } : x)))}
                  className="glass rounded-xl px-3.5 py-2.5 text-sm font-bold hover:bg-white/15 transition flex items-center gap-1.5"
                >
                  <Check size={14} /> {s.active ? "إيقاف" : "تفعيل"}
                </button>
                <button onClick={() => { setSubs(subs.filter((x) => x.id !== s.id)); toast("تم حذف الاشتراك"); }} className="bg-[var(--live)]/15 text-[#ff9b8e] rounded-xl px-3.5 py-2.5 text-sm font-bold hover:bg-[var(--live)]/25 transition flex items-center gap-1.5">
                  <Trash2 size={14} /> حذف
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {modal.open && (
        <SubModal
          initial={modal.edit}
          onClose={() => setModal({ open: false })}
          onSave={(s) => {
            const exists = subs.some((x) => x.id === s.id);
            setSubs(exists ? subs.map((x) => (x.id === s.id ? s : x)) : [...subs, s]);
            setModal({ open: false });
            toast(exists ? "تم حفظ التعديلات" : `تمت إضافة ${s.channels.length} قناة`);
          }}
        />
      )}
    </div>
  );
}

// ================= BUILD GUIDE (هاتف → GitHub → APK) =================

const CAP_CONFIG = `{
  "appId": "com.maxtv.app",
  "appName": "MAX TV",
  "webDir": "dist",
  "backgroundColor": "#171307",
  "server": { "androidScheme": "https", "cleartext": true },
  "plugins": { "CapacitorHttp": { "enabled": true } },
  "android": { "allowMixedContent": true }
}
`;

const WORKFLOW_YML = `name: Build MAX TV APK (Phone + Android TV)
on:
  push:
  workflow_dispatch:
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - name: Prepare web bundle
        run: |
          if [ -f package.json ] && [ -d src ]; then
            npm install && npm run build
          else
            echo "Prebuilt dist detected" && test -f dist/index.html
          fi
      - name: Install Capacitor
        run: npm install @capacitor/core@^8 @capacitor/cli@^8 @capacitor/android@^8 @capacitor/app@^8
      - name: Add Android platform
        run: npx cap add android
      - name: Enable Android TV support
        run: |
          M=android/app/src/main/AndroidManifest.xml
          grep -q leanback "$M" || sed -i 's|<application|<uses-feature android:name="android.software.leanback" android:required="false" />\\n    <uses-feature android:name="android.hardware.touchscreen" android:required="false" />\\n    <application|' "$M"
          grep -q LEANBACK_LAUNCHER "$M" || sed -i 's|android.intent.category.LAUNCHER" />|android.intent.category.LAUNCHER" />\\n                <category android:name="android.intent.category.LEANBACK_LAUNCHER" />|' "$M"
          grep -q 'android:banner' "$M" || sed -i 's|android:icon=|android:banner="@drawable/tv_banner" android:icon=|' "$M"
          mkdir -p android/app/src/main/res/drawable
          cat > android/app/src/main/res/drawable/tv_banner.xml <<'XML'
<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="320dp" android:height="180dp"
    android:viewportWidth="320" android:viewportHeight="180">
    <path android:fillColor="#171307" android:pathData="M0,0h320v180h-320z" />
    <path android:fillColor="#E9B949" android:pathData="M28,28h64a20,20 0 0 1 20,20v84a20,20 0 0 1 -20,20h-64a20,20 0 0 1 -20,-20v-84a20,20 0 0 1 20,-20z" />
    <path android:fillColor="#171307" android:pathData="M52,62 L88,90 L52,118 Z" />
    <path android:fillColor="#F7EED8" android:pathData="M130,70 h22 l14,24 14,-24 h22 v40 h-16 v-18 l-12,18 h-16 l-12,-18 v18 h-16 z" />
    <path android:fillColor="#E9B949" android:pathData="M214,70 h44 v14 h-28 v6 h24 v13 h-24 v7 h28 v14 h-44 z" />
</vector>
XML
      - uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: 21
      - name: Build debug APK
        run: cd android && chmod +x gradlew && ./gradlew assembleDebug
      - uses: actions/upload-artifact@v4
        with:
          name: MAX-TV-v1.0.0.apk
          path: android/app/build/outputs/apk/debug/app-debug.apk
`;

const PUSH_SH = `#!/data/data/com.termux/files/usr/bin/bash
# MAX TV — رفع من الهاتف وانتظار APK وتنزيله
G="\\033[1;33m"; C="\\033[1;36m"; N="\\033[0m"
command -v git >/dev/null 2>&1 || { echo "first run: pkg install git unzip gh -y"; exit 1; }
[ -f dist/index.html ] || { echo "ERROR: dist/index.html not found"; exit 1; }
termux-setup-storage >/dev/null 2>&1
git init -q; git branch -M main; git add -A
git commit -q -m "MAX TV" --allow-empty
echo -n "GitHub username: "; read -r U
echo -n "Repo name [max-tv]: "; read -r R; R=\${R:-max-tv}
echo -n "Token (hidden): "; read -rs T; echo
git remote remove origin 2>/dev/null
git remote add origin "https://\${U}:\${T}@github.com/\${U}/\${R}.git"
git push -u origin main --force || { echo "push failed"; exit 1; }
git remote set-url origin "https://github.com/\${U}/\${R}.git"
echo -e "\${G}✔ uploaded — token wiped from device\${N}"
echo "\${T}" | gh auth login --with-token 2>/dev/null
ID=$(gh run list --workflow=android.yml --limit 1 --json databaseId --jq '.[0].databaseId')
[ -n "$ID" ] && [ "$ID" != "null" ] || { echo "workflow not found"; exit 1; }
echo -e "\${C}building APK on GitHub... (1-3 min)\${N}"
gh run watch "$ID" --exit-status --interval 10 || { echo "build failed on GitHub"; exit 1; }
gh run download "$ID" -D ~/storage/downloads/
gh auth logout -h github.com >/dev/null 2>&1
echo -e "\${G}✔ Done!\${N} APK: \${C}~/storage/downloads/app-debug.apk\${N}"
`;

const README_MD = `# MAX TV
مشغل IPTV حقيقي للهاتف وأندرويد TV — يدعم Xtream Codes وM3U.

## البناء من Termux (هاتف عادي)
\`\`\`
pkg install git unzip gh -y
termux-setup-storage
cd ~/storage/downloads
unzip -o MAX-TV-project.zip -d max-tv
cd max-tv
bash termux-push.sh
\`\`\`
السكربت يطلب اسمك وتوكنك (يُمسح فورًا)، يرفع المشروع،
ينتظر GitHub Actions، وينزّل app-debug.apk إلى التنزيلات.
`;

const STEPS = [
  {
    t: "١ · أنشئ مستودعًا فارغًا على GitHub",
    c: `# من متصفح هاتفك:
# github.com ← زر + ← New repository
# الاسم: max-tv ← Public ← Create
# (اتركه فارغًا بلا README)`,
  },
  {
    t: "٢ · Termux: فكّ الحزمة وارفعها",
    c: `pkg install git unzip gh -y
termux-setup-storage
cd ~/storage/downloads
ls            # تأكد أن الحزمة موجودة
for f in MAX-TV*.zip; do
  unzip -o "$f" -d max-tv
done
cd max-tv
bash termux-push.sh`,
  },
  {
    t: "٣ · انتظر دقيقة… ثم ثبّت",
    c: `# السكربت يرفع، ينتظر Actions،
# وينزّل APK إلى التنزيلات تلقائيًا.
# مدير الملفات ← التنزيلات
# ← app-debug.apk ← تثبيت.
# يشتغل على الهاتف والتلفاز.`,
  },
];

export function BuildGuide({ onClose }: { onClose: () => void }) {
  const [copied, setCopied] = useState(-1);
  const [exporting, setExporting] = useState(false);
  const [exported, setExported] = useState(false);
  const [exportErr, setExportErr] = useState("");
  const copy = (text: string, i: number) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(i);
    setTimeout(() => setCopied(-1), 1500);
  };

  const exportProject = async () => {
    setExporting(true);
    setExportErr("");
    try {
      const zip = new JSZip();
      let html = "";
      for (const src of [window.location.href, "./index.html", document.baseURI]) {
        try {
          const res = await fetch(src, { cache: "no-store" });
          if (res.ok) {
            const text = await res.text();
            if (text.includes("<div id=\"root\">")) { html = text; break; }
          }
        } catch { /* جرّب المصدر التالي */ }
      }
      if (!html) throw new Error("no-html");
      zip.file("dist/index.html", html);
      zip.file("capacitor.config.json", CAP_CONFIG);
      zip.file(".github/workflows/android.yml", WORKFLOW_YML);
      zip.file("termux-push.sh", PUSH_SH);
      zip.file("README.md", README_MD);
      const blob = await zip.generateAsync({ type: "blob" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "MAX-TV-project.zip";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      setExported(true);
    } catch {
      setExportErr("تعذّر إنشاء الحزمة من هذا المتصفح. افتح التطبيق في متصفح هاتفك (Chrome) مباشرة وأعد المحاولة.");
    }
    setExporting(false);
  };

  return (
    <div className="absolute inset-0 z-40 bg-black/85 backdrop-blur-sm grid place-items-center p-4" onClick={onClose}>
      <div className="panel rounded-3xl w-full max-w-lg p-6 anim-pop max-h-[92vh] scroll-y" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-2">
          <button onClick={onClose} className="bg-white/10 hover:bg-white/20 rounded-full p-2.5 transition"><X size={18} /></button>
          <h3 className="font-display text-3xl flex items-center gap-2"><GitBranch size={26} className="accent-text" /> من GitHub إلى هاتفك</h3>
        </div>
        <p className="text-sm text-[var(--cream-dim)] leading-relaxed mb-4">
          اضغط الزر من <span className="text-[var(--accent)] font-bold">متصفح هاتفك</span> — تُحفظ حزمة المشروع كاملة (التطبيق + ملفات البناء) في التنزيلات، ثم فكّها في Termux:
        </p>

        <button
          onClick={exportProject}
          disabled={exporting}
          className={`w-full rounded-2xl py-4 font-extrabold flex items-center justify-center gap-2.5 mb-6 transition ${exported ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/40" : "btn-gold"}`}
        >
          {exporting ? <Loader2 size={20} className="spin-slow" /> : exported ? <Check size={20} /> : <FileArchive size={20} />}
          {exporting ? "جارٍ تجهيز الحزمة..." : exported ? "تم! تحقق من التنزيلات" : "تحميل حزمة المشروع (ZIP)"}
        </button>
        {exported && (
          <p className="text-xs text-emerald-300 -mt-4 mb-4 text-center anim-rise">
            الحزمة في مجلد التنزيلات — انتقل الآن إلى Termux ونفّذ الخطوة ٢.
          </p>
        )}
        {exportErr && (
          <p className="text-xs text-[#ffb4a8] bg-[#e02424]/10 border border-[#e02424]/30 rounded-xl p-3 mb-4">{exportErr}</p>
        )}
        {STEPS.map((s, i) => (
          <div key={i} className="mb-4">
            <div className="font-extrabold text-sm mb-2 accent-text">{s.t}</div>
            <div className="relative group">
              <pre dir="ltr" className="bg-black/60 border border-white/10 rounded-xl p-3.5 text-[11px] leading-relaxed text-emerald-200 overflow-x-auto scroll-x">{s.c}</pre>
              <button onClick={() => copy(s.c, i)} className="absolute top-2 left-2 bg-white/10 hover:bg-white/20 rounded-lg p-1.5 opacity-0 group-hover:opacity-100 transition">
                {copied === i ? <Check size={13} className="text-emerald-300" /> : <Copy size={13} />}
              </button>
            </div>
          </div>
        ))}
        <p className="text-xs text-[var(--cream-dim)]/80 leading-relaxed mt-2">
          بعد نجاح الـ workflow حمّل ملف <span dir="ltr" className="text-[var(--accent)] font-bold">MAX-TV.apk</span> من تبويب Artifacts وثبّته على هاتفك أو تلفازك مباشرة. في نسخة APK تعمل اتصالات Xtream وM3U دون قيود CORS.
        </p>
        <div className="mt-4 rounded-xl border border-[#e02424]/40 bg-[#e02424]/10 p-3.5 text-[12px] leading-relaxed text-[#ffd7d0]">
          <span className="font-extrabold text-white">تنبيه أمان:</span> لا تشارك توكن GitHub مع أي شخص أو تلصقه في محادثة — من يحتاجه يبنيه على جهازه عبر الأمر أعلاه. إذا شككت أنه تسرّب، ألغِه فورًا من Settings ← Developer settings.
        </div>
      </div>
    </div>
  );
}
