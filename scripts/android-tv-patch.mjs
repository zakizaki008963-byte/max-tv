// يضيف دعم Android TV الحقيقي إلى مشروع Capacitor:
// - Leanback launcher (يظهر التطبيق في قائمة تطبيقات التلفاز)
// - Banner أيقونة خاص بالشاشة الكبيرة
// - يجعل اللمس غير إلزامي حتى يعمل بأسهم جهاز التحكم
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";

const manifestPath = "android/app/src/main/AndroidManifest.xml";
if (!existsSync(manifestPath)) {
  console.error("AndroidManifest.xml not found — run `npx cap add android` first.");
  process.exit(1);
}

let xml = readFileSync(manifestPath, "utf8");

// 1) ميزات الجهاز: التلفاز مدعوم، اللمس اختياري
const features = `
    <uses-feature android:name="android.software.leanback" android:required="false" />
    <uses-feature android:name="android.hardware.touchscreen" android:required="false" />
    <uses-feature android:name="android.hardware.faketouch" android:required="false" />`;
if (!xml.includes("android.software.leanback")) {
  xml = xml.replace("<application", `${features}\n    <application`);
}

// 1b) allow http streams
if (!xml.includes("usesCleartextTraffic")) {
  xml = xml.replace("<application", '<application\n        android:usesCleartextTraffic="true"');
}

// 2) Banner في وسم التطبيق
if (!xml.includes("android:banner")) {
  xml = xml.replace(/<application([^>]*)android:icon/, '<application$1android:icon');
  xml = xml.replace(
    /android:label="([^"]*)"/,
    'android:label="$1"\n        android:banner="@drawable/tv_banner"'
  );
}

// 3) نية Leanback launcher حتى يظهر في شاشة التلفاز الرئيسية
if (!xml.includes("LEANBACK_LAUNCHER")) {
  xml = xml.replace(
    /<category android:name="android\.intent\.category\.LAUNCHER" \/>/,
    `<category android:name="android.intent.category.LAUNCHER" />\n                <category android:name="android.intent.category.LEANBACK_LAUNCHER" />`
  );
}

writeFileSync(manifestPath, xml);

// 4) Banner رسومي موجه (16:9) خاص بأندرويد TV
const drawableDir = "android/app/src/main/res/drawable";
mkdirSync(drawableDir, { recursive: true });
writeFileSync(
  `${drawableDir}/tv_banner.xml`,
  `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="320dp" android:height="180dp"
    android:viewportWidth="320" android:viewportHeight="180">
    <path android:fillColor="#171307" android:pathData="M0,0h320v180h-320z" />
    <path android:fillColor="#E9B949" android:pathData="M28,28h64a20,20 0 0 1 20,20v84a20,20 0 0 1 -20,20h-64a20,20 0 0 1 -20,-20v-84a20,20 0 0 1 20,-20z" />
    <path android:fillColor="#171307" android:pathData="M52,62 L88,90 L52,118 Z" />
    <path android:fillColor="#F7EED8" android:pathData="M130,70 h22 l14,24 14,-24 h22 v40 h-16 v-18 l-12,18 h-16 l-12,-18 v18 h-16 z" />
    <path android:fillColor="#E9B949" android:pathData="M214,70 h44 v14 h-28 v6 h24 v13 h-24 v7 h28 v14 h-44 z" />
</vector>
`
);

console.log("✔ Android TV support patched: Leanback launcher + TV banner + D-pad ready.");
