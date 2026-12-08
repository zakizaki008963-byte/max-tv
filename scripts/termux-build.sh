#!/data/data/com.termux/files/usr/bin/bash
# ============================================================
#  MAX TV — بناء تطبيق حقيقي (APK) من الهاتف عبر Termux
#  شغّله من داخل مجلد المشروع:  bash scripts/termux-build.sh
# ============================================================
set -u
G="\033[1;33m"; R="\033[1;31m"; C="\033[1;36m"; N="\033[0m"
say(){ echo -e "${G}▸${N} $1"; }
err(){ echo -e "${R}✗${N} $1"; exit 1; }

command -v pkg >/dev/null 2>&1 || err "هذا السكربت يعمل داخل Termux فقط."

say "تثبيت الأدوات (nodejs, git, gh)..."
pkg update -y >/dev/null && pkg install -y nodejs git gh >/dev/null || err "فشل تثبيت الأدوات."
termux-setup-storage >/dev/null 2>&1

[ -f package.json ] || err "شغّل السكربت من مجلد المشروع (حيث يوجد package.json)."

say "تثبيت اعتماديات المشروع..."
npm install --no-audit --no-fund || err "فشل npm install."

say "بناء حزمة MAX TV..."
npm run build || err "فشل البناء."

# ---------- Git ----------
if [ ! -d .git ]; then git init -q; git branch -M main; fi
git add -A
git commit -q -m "MAX TV build $(date +%m-%d_%H:%M)" --allow-empty

echo -e "${C}اسم مستخدم GitHub:${N}"; read -r GH_USER
echo -e "${C}اسم المستودع (افتراضي max-tv):${N}"; read -r GH_REPO; GH_REPO=${GH_REPO:-max-tv}
echo -e "${C}توكن GitHub (مخفي — يبقى على جهازك فقط):${N}"; read -rs GH_TOKEN; echo

say "رفع المشروع إلى GitHub..."
git remote remove origin 2>/dev/null
git remote add origin "https://${GH_USER}:${GH_TOKEN}@github.com/${GH_USER}/${GH_REPO}.git"
git push -u origin main 2>/dev/null || git push -u origin main --force || err "فشل الرفع — تحقق من التوكن ووجود المستودع."
# مسح التوكن من إعدادات git فورًا
git remote set-url origin "https://github.com/${GH_USER}/${GH_REPO}.git"
say "تم مسح التوكن من إعدادات الجهاز ✔"

say "انتظار بناء APK على خوادم GitHub (دقيقة إلى ثلاث)..."
echo "$GH_TOKEN" | gh auth login --with-token 2>/dev/null
RUN_ID=$(gh run list --workflow=android.yml --limit 1 --json databaseId --jq '.[0].databaseId' 2>/dev/null)
[ -n "$RUN_ID" ] && [ "$RUN_ID" != "null" ] || err "لم يُعثر على Workflow — تأكد أن .github/workflows/android.yml موجود في المستودع."
gh run watch "$RUN_ID" --exit-status --interval 10 || err "فشل البناء على GitHub — افتح تبويب Actions لقراءة السجل."

say "تنزيل ملف APK إلى مجلد التنزيلات..."
gh run download "$RUN_ID" -D ~/storage/downloads/ 2>/dev/null \
  || gh run download "$RUN_ID" -n "MAX-TV-v1.0.0.apk" -D ~/storage/downloads/
gh auth logout -h github.com >/dev/null 2>&1

echo
echo -e "${G}✔ تم بنجاح!${N} الملف: ${C}~/storage/downloads/app-debug.apk${N}"
echo -e "افتح مدير الملفات ← التنزيلات ← اضغط على الملف ← فعّل «مصادر غير معروفة» للتثبيت."
echo -e "يعمل على الهاتف (شريط سفلي) والتلفاز (شريط جانبي + ريموت)."
