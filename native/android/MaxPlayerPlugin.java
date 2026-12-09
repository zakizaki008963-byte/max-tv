package __PACKAGE__;

import android.content.Intent;

import androidx.activity.result.ActivityResult;

import com.getcapacitor.JSArray;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONObject;

import java.util.ArrayList;

/** Opens the native ExoPlayer screen. Resolves when the user closes it. */
@CapacitorPlugin(name = "MaxPlayer")
public class MaxPlayerPlugin extends Plugin {

    @PluginMethod
    public void play(PluginCall call) {
        try {
            JSArray items = call.getArray("items");
            Integer idx = call.getInt("index", 0);
            int index = idx == null ? 0 : idx;
            if (items == null || items.length() == 0) {
                call.reject("empty playlist");
                return;
            }
            ArrayList<String> urls = new ArrayList<>();
            ArrayList<String> names = new ArrayList<>();
            for (int i = 0; i < items.length(); i++) {
                JSONObject o = items.getJSONObject(i);
                urls.add(o.optString("url", ""));
                names.add(o.optString("name", ""));
            }
            PlayerActivity.urls = urls;
            PlayerActivity.names = names;
            Intent intent = new Intent(getContext(), PlayerActivity.class);
            intent.putExtra("index", index);
            startActivityForResult(call, intent, "playerClosed");
        } catch (Exception e) {
            call.reject(String.valueOf(e.getMessage()));
        }
    }

    @ActivityCallback
    private void playerClosed(PluginCall call, ActivityResult result) {
        if (call != null) {
            call.resolve();
        }
    }
}
