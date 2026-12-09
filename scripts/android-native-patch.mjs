// Runs after `npx cap add android`: installs the native ExoPlayer screen + plugin.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";

const cfg = JSON.parse(readFileSync("capacitor.config.json", "utf8"));
const pkg = cfg.appId;
const dir = `android/app/src/main/java/${pkg.split(".").join("/")}`;
mkdirSync(dir, { recursive: true });

// 1) Java sources
for (const f of ["PlayerActivity.java", "MaxPlayerPlugin.java"]) {
  const src = readFileSync(`native/android/${f}`, "utf8").split("__PACKAGE__").join(pkg);
  writeFileSync(`${dir}/${f}`, src);
}

// 2) MainActivity registers the plugin
if (existsSync(`${dir}/MainActivity.kt`)) throw new Error("MainActivity.kt found - expected Java template");
writeFileSync(
  `${dir}/MainActivity.java`,
  `package ${pkg};

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(MaxPlayerPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
`
);

// 3) Media3 dependencies
const gradlePath = "android/app/build.gradle";
let gradle = readFileSync(gradlePath, "utf8");
if (!gradle.includes("media3-exoplayer")) {
  const deps = `dependencies {
    implementation "androidx.media3:media3-exoplayer:1.5.1"
    implementation "androidx.media3:media3-exoplayer-hls:1.5.1"
    implementation "androidx.media3:media3-datasource:1.5.1"
    implementation "androidx.media3:media3-ui:1.5.1"`;
  if (!/^dependencies\s*\{/m.test(gradle)) throw new Error("dependencies block not found in app/build.gradle");
  gradle = gradle.replace(/^dependencies\s*\{/m, deps);
  writeFileSync(gradlePath, gradle);
}

// 4) Manifest: declare the player activity
const manPath = "android/app/src/main/AndroidManifest.xml";
let xml = readFileSync(manPath, "utf8");
if (!xml.includes("PlayerActivity")) {
  xml = xml.replace(
    "</application>",
    `    <activity
            android:name=".PlayerActivity"
            android:exported="false"
            android:screenOrientation="sensorLandscape"
            android:configChanges="orientation|screenSize|keyboardHidden|smallestScreenSize|screenLayout|uiMode|keyboard|navigation"
            android:theme="@style/Theme.AppCompat.NoActionBar" />
    </application>`
  );
  writeFileSync(manPath, xml);
}
console.log("Native player patched for", pkg);
