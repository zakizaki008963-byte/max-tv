package __PACKAGE__;

import android.content.Intent;

import androidx.activity.result.ActivityResult;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.util.ArrayList;
import java.util.HashSet;

/** Opens the native ExoPlayer screen. Resolves when the user closes it, returning favourites + watched ids. */
@CapacitorPlugin(name = "MaxPlayer")
public class MaxPlayerPlugin extends Plugin {

    private static ArrayList<String> strings(JSArray a) throws Exception {
        ArrayList<String> out = new ArrayList<>();
        if (a == null) return out;
        for (int i = 0; i < a.length(); i++) out.add(a.isNull(i) ? "" : String.valueOf(a.get(i)));
        return out;
    }

    @PluginMethod
    public void play(PluginCall call) {
        try {
            ArrayList<String> urls = strings(call.getArray("urls"));
            if (urls.isEmpty()) {
                call.reject("empty playlist");
                return;
            }
            int n = urls.size();
            ArrayList<String> ids = strings(call.getArray("ids"));
            ArrayList<String> names = strings(call.getArray("names"));
            ArrayList<String> groups = strings(call.getArray("groups"));
            JSArray numArr = call.getArray("nums");
            ArrayList<Integer> nums = new ArrayList<>();
            for (int i = 0; i < n; i++) {
                int v = i + 1;
                if (numArr != null && i < numArr.length()) v = numArr.optInt(i, i + 1);
                nums.add(v);
            }
            // pad so every list has the same length
            while (ids.size() < n) ids.add("i" + ids.size());
            while (names.size() < n) names.add("");
            while (groups.size() < n) groups.add("");

            PlayerActivity.live = call.getBoolean("live", true);
            PlayerActivity.ids = ids;
            PlayerActivity.names = names;
            PlayerActivity.urls = urls;
            PlayerActivity.groups = groups;
            PlayerActivity.nums = nums;
            PlayerActivity.startGroup = call.getString("group", "");
            PlayerActivity.favs = new HashSet<>(strings(call.getArray("favs")));

            Integer idx = call.getInt("index", 0);
            Intent intent = new Intent(getContext(), PlayerActivity.class);
            intent.putExtra("index", idx == null ? 0 : idx);
            startActivityForResult(call, intent, "playerClosed");
        } catch (Exception e) {
            call.reject(String.valueOf(e.getMessage()));
        }
    }

    @ActivityCallback
    private void playerClosed(PluginCall call, ActivityResult result) {
        if (call == null) return;
        JSObject ret = new JSObject();
        try {
            Intent data = result == null ? null : result.getData();
            if (data != null) {
                ArrayList<String> favs = data.getStringArrayListExtra("favs");
                ArrayList<String> watched = data.getStringArrayListExtra("watched");
                if (favs != null) ret.put("favs", new JSArray(favs));
                if (watched != null) ret.put("watched", new JSArray(watched));
            }
        } catch (Exception ignored) {
        }
        call.resolve(ret);
    }
}
