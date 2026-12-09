package __PACKAGE__;

import android.content.Intent;
import android.content.SharedPreferences;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.ColorDrawable;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.StateListDrawable;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.text.TextUtils;
import android.view.GestureDetector;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.widget.AdapterView;
import android.widget.BaseAdapter;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ListView;
import android.widget.TextView;

import androidx.activity.OnBackPressedCallback;
import androidx.appcompat.app.AppCompatActivity;
import androidx.media3.common.C;
import androidx.media3.common.MediaItem;
import androidx.media3.common.MimeTypes;
import androidx.media3.common.PlaybackException;
import androidx.media3.common.Player;
import androidx.media3.datasource.DefaultHttpDataSource;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory;
import androidx.media3.ui.AspectRatioFrameLayout;
import androidx.media3.ui.PlayerView;
import androidx.media3.ui.TrackSelectionDialogBuilder;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Native full-screen player (ExoPlayer).
 * Live mode : info bar + buttons (back / channels / favourite / audio / size / pause) + channel list panel.
 * VOD mode  : default ExoPlayer controller (seek bar, prev/next episode).
 * Remote    : Up/Down or CH+/CH- zap, Left opens the channel list, OK shows the bar, Back closes.
 */
public class PlayerActivity extends AppCompatActivity {

    // ---- data handed over by MaxPlayerPlugin (same process) ----
    public static boolean live = true;
    public static ArrayList<String> ids = new ArrayList<>();
    public static ArrayList<String> names = new ArrayList<>();
    public static ArrayList<String> urls = new ArrayList<>();
    public static ArrayList<String> groups = new ArrayList<>();
    public static ArrayList<Integer> nums = new ArrayList<>();
    public static String startGroup = "";
    public static HashSet<String> favs = new HashSet<>();

    private static final String UA = "VLC/3.0.20 LibVLC/3.0.20";
    private static final String FAV_KEY = "\u0001fav";
    private static final int MAX_RETRIES = 3;

    private ExoPlayer player;
    private PlayerView playerView;
    private FrameLayout root;
    private LinearLayout bar;
    private TextView numView, nameView, groupView, statusView;
    private TextView btnChannels, btnFav, btnAspect, btnPause;
    private LinearLayout panel;
    private ListView catList, chList;
    private CatAdapter catAdapter;
    private ChAdapter chAdapter;

    private int cur = 0;
    private int retries = 0;
    private int aspect = 1;
    private int catSel = 0;
    private final ArrayList<String> catKeys = new ArrayList<>();
    private final ArrayList<Integer> catCounts = new ArrayList<>();
    private ArrayList<Integer> view = new ArrayList<>();
    private final HashSet<String> watched = new HashSet<>();

    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable hideBarRun = new Runnable() {
        @Override
        public void run() {
            if (bar != null && !panelVisible()) bar.setVisibility(View.GONE);
        }
    };
    private GestureDetector gestures;

    private static final int[] ASPECT_MODES = {
            AspectRatioFrameLayout.RESIZE_MODE_FIT,
            AspectRatioFrameLayout.RESIZE_MODE_ZOOM,
            AspectRatioFrameLayout.RESIZE_MODE_FILL};
    private static final String[] ASPECT_LABELS = {"\u0645\u0644\u0627\u0626\u0645", "\u0645\u0644\u0621 \u0627\u0644\u0634\u0627\u0634\u0629", "\u062a\u0645\u062f\u064a\u062f"};

    public static String lastError = null;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        lastError = null;
        try {
            init();
        } catch (Throwable t) {
            lastError = t.getClass().getSimpleName() + ": " + t.getMessage();
            finish();
        }
    }

    private void init() {
        if (urls == null || urls.isEmpty()) {
            finish();
            return;
        }
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        hideSystemUi();

        SharedPreferences prefs = getSharedPreferences("maxplayer", MODE_PRIVATE);
        aspect = Math.max(0, Math.min(prefs.getInt("aspect", 1), 2));
        cur = Math.max(0, Math.min(getIntent().getIntExtra("index", 0), urls.size() - 1));

        root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);
        root.setLayoutDirection(View.LAYOUT_DIRECTION_LTR);

        playerView = new PlayerView(this);
        playerView.setUseController(!live);
        playerView.setControllerShowTimeoutMs(4000);
        playerView.setShowBuffering(PlayerView.SHOW_BUFFERING_ALWAYS);
        playerView.setResizeMode(ASPECT_MODES[aspect]);
        root.addView(playerView, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        statusView = new TextView(this);
        statusView.setTextColor(Color.WHITE);
        statusView.setTextSize(18f);
        statusView.setGravity(Gravity.CENTER);
        statusView.setPadding(dp(28), dp(16), dp(28), dp(16));
        statusView.setBackgroundColor(0xCC000000);
        statusView.setVisibility(View.GONE);
        FrameLayout.LayoutParams sp = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        sp.gravity = Gravity.CENTER;
        root.addView(statusView, sp);

        if (live) buildLiveUi();

        setContentView(root);

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (panelVisible()) hidePanel();
                else finish();
            }
        });

        DefaultHttpDataSource.Factory http = new DefaultHttpDataSource.Factory()
                .setUserAgent(UA)
                .setAllowCrossProtocolRedirects(true)
                .setConnectTimeoutMs(15000)
                .setReadTimeoutMs(20000);
        player = new ExoPlayer.Builder(this)
                .setMediaSourceFactory(new DefaultMediaSourceFactory(http))
                .build();
        playerView.setPlayer(player);

        player.addListener(new Player.Listener() {
            @Override
            public void onPlayerError(PlaybackException error) {
                handleError(error);
            }

            @Override
            public void onPlaybackStateChanged(int state) {
                if (state == Player.STATE_READY) {
                    retries = 0;
                    statusView.setVisibility(View.GONE);
                }
                updatePauseLabel();
            }

            @Override
            public void onIsPlayingChanged(boolean isPlaying) {
                updatePauseLabel();
            }

            @Override
            public void onMediaItemTransition(MediaItem mediaItem, int reason) {
                if (!live && player != null) {
                    int i = player.getCurrentMediaItemIndex();
                    if (i >= 0 && i < names.size()) showStatus(names.get(i), 3000);
                }
            }
        });

        if (live) {
            gestures = new GestureDetector(this, new GestureDetector.SimpleOnGestureListener() {
                @Override
                public boolean onFling(MotionEvent e1, MotionEvent e2, float vx, float vy) {
                    if (e1 == null || e2 == null || panelVisible()) return false;
                    float dy = e2.getY() - e1.getY();
                    float dx = e2.getX() - e1.getX();
                    if (Math.abs(dy) > dp(60) && Math.abs(dy) > Math.abs(dx) * 1.5f) {
                        zap(dy < 0 ? 1 : -1);
                        return true;
                    }
                    return false;
                }
            });
            playerView.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    if (panelVisible()) hidePanel();
                    else if (bar.getVisibility() == View.VISIBLE) bar.setVisibility(View.GONE);
                    else showBar(true);
                }
            });
            buildCategories();
            catSel = indexOfCategory(startGroup);
            view = computeView(catSel);
            playGlobal(cur);
        } else {
            ArrayList<MediaItem> items = new ArrayList<>();
            for (String u : urls) items.add(buildItem(u));
            player.setMediaItems(items, cur, 0L);
            player.prepare();
            player.play();
            if (cur < names.size()) showStatus(names.get(cur), 3000);
        }
    }

    // ------------------------------------------------------------------ UI
    private int dp(int v) {
        return (int) (v * getResources().getDisplayMetrics().density + 0.5f);
    }

    private GradientDrawable rounded(int color) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(color);
        g.setCornerRadius(dp(10));
        return g;
    }

    private TextView button(String label, final Runnable action) {
        TextView t = new TextView(this);
        t.setText(label);
        t.setTextSize(16f);
        t.setTypeface(Typeface.DEFAULT_BOLD);
        t.setGravity(Gravity.CENTER);
        t.setSingleLine(true);
        t.setPadding(dp(16), dp(10), dp(16), dp(10));
        t.setFocusable(true);
        t.setClickable(true);
        StateListDrawable bg = new StateListDrawable();
        bg.addState(new int[]{android.R.attr.state_focused}, rounded(0xFFE9B949));
        bg.addState(new int[]{android.R.attr.state_pressed}, rounded(0xFFE9B949));
        bg.addState(new int[]{}, rounded(0x33FFFFFF));
        t.setBackground(bg);
        t.setTextColor(new ColorStateList(
                new int[][]{{android.R.attr.state_focused}, {android.R.attr.state_pressed}, {}},
                new int[]{0xFF1A1405, 0xFF1A1405, Color.WHITE}));
        t.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                action.run();
                scheduleHideBar();
            }
        });
        return t;
    }

    private void buildLiveUi() {
        bar = new LinearLayout(this);
        bar.setOrientation(LinearLayout.VERTICAL);
        bar.setBackgroundColor(0xCC000000);
        bar.setPadding(dp(20), dp(12), dp(20), dp(14));
        bar.setVisibility(View.GONE);

        LinearLayout info = new LinearLayout(this);
        info.setOrientation(LinearLayout.HORIZONTAL);
        info.setGravity(Gravity.CENTER_VERTICAL);

        numView = new TextView(this);
        numView.setTextColor(0xFFE9B949);
        numView.setTextSize(28f);
        numView.setTypeface(Typeface.DEFAULT_BOLD);
        numView.setPadding(0, 0, dp(14), 0);
        info.addView(numView);

        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);
        nameView = new TextView(this);
        nameView.setTextColor(Color.WHITE);
        nameView.setTextSize(21f);
        nameView.setTypeface(Typeface.DEFAULT_BOLD);
        nameView.setSingleLine(true);
        nameView.setEllipsize(TextUtils.TruncateAt.END);
        groupView = new TextView(this);
        groupView.setTextColor(0xFFBDBDBD);
        groupView.setTextSize(13f);
        groupView.setSingleLine(true);
        col.addView(nameView);
        col.addView(groupView);
        info.addView(col, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        TextView liveTag = new TextView(this);
        liveTag.setText("\u25cf \u0645\u0628\u0627\u0634\u0631");
        liveTag.setTextColor(0xFFFF5A4D);
        liveTag.setTextSize(14f);
        liveTag.setTypeface(Typeface.DEFAULT_BOLD);
        info.addView(liveTag);
        bar.addView(info);

        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER_VERTICAL);
        row.setPadding(0, dp(10), 0, 0);

        TextView btnBack = button("\u0631\u062c\u0648\u0639", new Runnable() {
            @Override
            public void run() {
                finish();
            }
        });
        btnChannels = button("\u0627\u0644\u0642\u0646\u0648\u0627\u062a", new Runnable() {
            @Override
            public void run() {
                showPanel();
            }
        });
        btnFav = button("\u2661 \u0627\u0644\u0645\u0641\u0636\u0644\u0629", new Runnable() {
            @Override
            public void run() {
                toggleFav(cur);
            }
        });
        TextView btnAudio = button("\u0627\u0644\u0635\u0648\u062a", new Runnable() {
            @Override
            public void run() {
                try {
                    new TrackSelectionDialogBuilder(PlayerActivity.this, "\u0627\u0644\u0635\u0648\u062a", player, C.TRACK_TYPE_AUDIO)
                            .build().show();
                } catch (Exception ignored) {
                }
            }
        });
        btnAspect = button(ASPECT_LABELS[aspect], new Runnable() {
            @Override
            public void run() {
                cycleAspect();
            }
        });
        btnPause = button("\u0625\u064a\u0642\u0627\u0641", new Runnable() {
            @Override
            public void run() {
                if (player == null) return;
                if (player.getPlayWhenReady()) player.pause();
                else player.play();
                updatePauseLabel();
            }
        });
        TextView[] btns = {btnBack, btnChannels, btnFav, btnAudio, btnAspect, btnPause};
        for (TextView b : btns) {
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lp.setMargins(dp(4), 0, dp(4), 0);
            row.addView(b, lp);
        }
        bar.addView(row);

        FrameLayout.LayoutParams bp = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        bp.gravity = Gravity.BOTTOM;
        root.addView(bar, bp);

        // ---- channel panel ----
        panel = new LinearLayout(this);
        panel.setOrientation(LinearLayout.HORIZONTAL);
        panel.setBackgroundColor(0xEE0B0B0B);
        panel.setVisibility(View.GONE);

        catList = newList();
        chList = newList();
        catAdapter = new CatAdapter();
        chAdapter = new ChAdapter();
        catList.setAdapter(catAdapter);
        chList.setAdapter(chAdapter);
        catList.setOnItemClickListener(new AdapterView.OnItemClickListener() {
            @Override
            public void onItemClick(AdapterView<?> parent, View v, int pos, long id) {
                catSel = pos;
                view = computeView(pos);
                chAdapter.notifyDataSetChanged();
                chList.setSelection(0);
                chList.requestFocus();
            }
        });
        chList.setOnItemClickListener(new AdapterView.OnItemClickListener() {
            @Override
            public void onItemClick(AdapterView<?> parent, View v, int pos, long id) {
                if (pos >= 0 && pos < view.size()) {
                    playGlobal(view.get(pos));
                    hidePanel();
                }
            }
        });
        chList.setOnItemLongClickListener(new AdapterView.OnItemLongClickListener() {
            @Override
            public boolean onItemLongClick(AdapterView<?> parent, View v, int pos, long id) {
                if (pos >= 0 && pos < view.size()) toggleFav(view.get(pos));
                return true;
            }
        });
        panel.addView(catList, new LinearLayout.LayoutParams(dp(210), ViewGroup.LayoutParams.MATCH_PARENT));
        panel.addView(chList, new LinearLayout.LayoutParams(dp(340), ViewGroup.LayoutParams.MATCH_PARENT));
        FrameLayout.LayoutParams pp = new FrameLayout.LayoutParams(
                dp(550), ViewGroup.LayoutParams.MATCH_PARENT);
        pp.gravity = Gravity.START;
        root.addView(panel, pp);
    }

    private ListView newList() {
        ListView l = new ListView(this);
        l.setDivider(null);
        l.setSelector(new ColorDrawable(0x66E9B949));
        l.setFocusable(true);
        l.setVerticalScrollBarEnabled(false);
        return l;
    }

    private TextView row(View convert, ViewGroup parent) {
        TextView t = convert instanceof TextView ? (TextView) convert : new TextView(parent.getContext());
        t.setTextColor(Color.WHITE);
        t.setTextSize(17f);
        t.setSingleLine(true);
        t.setEllipsize(TextUtils.TruncateAt.END);
        t.setGravity(Gravity.CENTER_VERTICAL);
        t.setPadding(dp(16), dp(13), dp(16), dp(13));
        return t;
    }

    private class CatAdapter extends BaseAdapter {
        @Override public int getCount() { return catKeys.size(); }
        @Override public Object getItem(int i) { return catKeys.get(i); }
        @Override public long getItemId(int i) { return i; }
        @Override
        public View getView(int i, View convert, ViewGroup parent) {
            TextView t = row(convert, parent);
            String key = catKeys.get(i);
            String label = key.isEmpty() ? "\u0643\u0644 \u0627\u0644\u0642\u0646\u0648\u0627\u062a" : (key.equals(FAV_KEY) ? "\u0627\u0644\u0645\u0641\u0636\u0644\u0629" : key);
            int n = key.equals(FAV_KEY) ? countFavs() : catCounts.get(i);
            t.setText(label + "  (" + n + ")");
            t.setTextColor(i == catSel ? 0xFFE9B949 : Color.WHITE);
            return t;
        }
    }

    private class ChAdapter extends BaseAdapter {
        @Override public int getCount() { return view.size(); }
        @Override public Object getItem(int i) { return view.get(i); }
        @Override public long getItemId(int i) { return i; }
        @Override
        public View getView(int i, View convert, ViewGroup parent) {
            TextView t = row(convert, parent);
            int gi = view.get(i);
            String fav = favs.contains(ids.get(gi)) ? "  \u2665" : "";
            t.setText(nums.get(gi) + "    " + names.get(gi) + fav);
            t.setTextColor(gi == cur ? 0xFFE9B949 : Color.WHITE);
            return t;
        }
    }

    // ------------------------------------------------------------ categories
    private void buildCategories() {
        catKeys.clear();
        catCounts.clear();
        catKeys.add("");
        catCounts.add(urls.size());
        catKeys.add(FAV_KEY);
        catCounts.add(0);
        LinkedHashMap<String, Integer> m = new LinkedHashMap<>();
        for (String g : groups) {
            Integer c = m.get(g);
            m.put(g, c == null ? 1 : c + 1);
        }
        for (Map.Entry<String, Integer> e : m.entrySet()) {
            catKeys.add(e.getKey());
            catCounts.add(e.getValue());
        }
    }

    private int indexOfCategory(String g) {
        if (g == null || g.equals("__all") || g.isEmpty() || g.equals("__recent")) return 0;
        if (g.equals("__fav")) return 1;
        for (int i = 2; i < catKeys.size(); i++) if (catKeys.get(i).equals(g)) return i;
        return 0;
    }

    private int countFavs() {
        int n = 0;
        for (String id : ids) if (favs.contains(id)) n++;
        return n;
    }

    private ArrayList<Integer> computeView(int sel) {
        ArrayList<Integer> out = new ArrayList<>();
        String key = sel < catKeys.size() ? catKeys.get(sel) : "";
        for (int i = 0; i < urls.size(); i++) {
            if (key.isEmpty()
                    || (key.equals(FAV_KEY) && favs.contains(ids.get(i)))
                    || (!key.equals(FAV_KEY) && groups.get(i).equals(key))) {
                out.add(i);
            }
        }
        return out;
    }

    // ------------------------------------------------------------- playback
    private MediaItem buildItem(String url) {
        MediaItem.Builder b = new MediaItem.Builder().setUri(url);
        if (url.toLowerCase().contains(".m3u8")) b.setMimeType(MimeTypes.APPLICATION_M3U8);
        return b.build();
    }

    private void playGlobal(int gi) {
        if (gi < 0 || gi >= urls.size()) return;
        cur = gi;
        retries = 0;
        statusView.setVisibility(View.GONE);
        watched.add(ids.get(gi));
        loadCurrent();
        updateInfo();
        showBar(false);
        if (chAdapter != null) chAdapter.notifyDataSetChanged();
    }

    private void loadCurrent() {
        player.setMediaItem(buildItem(urls.get(cur)));
        player.prepare();
        player.play();
    }

    private void zap(int delta) {
        if (view.isEmpty()) return;
        int pos = view.indexOf(cur);
        int next = pos < 0 ? 0 : (pos + delta + view.size()) % view.size();
        playGlobal(view.get(next));
    }

    private void updateInfo() {
        numView.setText(String.format("%02d", nums.get(cur)));
        nameView.setText(names.get(cur));
        groupView.setText(groups.get(cur));
        updateFavLabel();
        updatePauseLabel();
    }

    private void updateFavLabel() {
        if (btnFav == null) return;
        boolean f = favs.contains(ids.get(cur));
        btnFav.setText(f ? "\u2665 \u0627\u0644\u0645\u0641\u0636\u0644\u0629" : "\u2661 \u0627\u0644\u0645\u0641\u0636\u0644\u0629");
    }

    private void updatePauseLabel() {
        if (btnPause == null || player == null) return;
        btnPause.setText(player.getPlayWhenReady() ? "\u0625\u064a\u0642\u0627\u0641" : "\u062a\u0634\u063a\u064a\u0644");
    }

    private void toggleFav(int gi) {
        String id = ids.get(gi);
        if (favs.contains(id)) favs.remove(id);
        else favs.add(id);
        updateFavLabel();
        if (chAdapter != null) {
            if (catSel == 1) view = computeView(1);
            chAdapter.notifyDataSetChanged();
            catAdapter.notifyDataSetChanged();
        }
    }

    private void cycleAspect() {
        aspect = (aspect + 1) % ASPECT_MODES.length;
        playerView.setResizeMode(ASPECT_MODES[aspect]);
        btnAspect.setText(ASPECT_LABELS[aspect]);
        getSharedPreferences("maxplayer", MODE_PRIVATE).edit().putInt("aspect", aspect).apply();
    }

    private void handleError(PlaybackException error) {
        if (error.errorCode == PlaybackException.ERROR_CODE_BEHIND_LIVE_WINDOW) {
            player.seekToDefaultPosition();
            player.prepare();
            return;
        }
        if (live && retries < MAX_RETRIES) {
            retries++;
            showStatus("\u0625\u0639\u0627\u062f\u0629 \u0627\u0644\u0627\u062a\u0635\u0627\u0644... (" + retries + "/" + MAX_RETRIES + ")", 0);
            handler.postDelayed(new Runnable() {
                @Override
                public void run() {
                    if (player != null) loadCurrent();
                }
            }, 1500);
            return;
        }
        showStatus("\u062a\u0639\u0630\u0651\u0631 \u062a\u0634\u063a\u064a\u0644 \u0647\u0630\u0627 \u0627\u0644\u0628\u062b\n(" + error.getErrorCodeName() + ")", 0);
        if (live) showBar(true);
    }

    private void showStatus(String text, int hideAfterMs) {
        statusView.setText(text);
        statusView.setVisibility(View.VISIBLE);
        if (hideAfterMs > 0) {
            handler.postDelayed(new Runnable() {
                @Override
                public void run() {
                    statusView.setVisibility(View.GONE);
                }
            }, hideAfterMs);
        }
    }

    // ------------------------------------------------------- bar / panel UI
    private void showBar(boolean focus) {
        if (bar == null) return;
        bar.setVisibility(View.VISIBLE);
        if (focus && btnChannels != null) btnChannels.requestFocus();
        scheduleHideBar();
    }

    private void scheduleHideBar() {
        handler.removeCallbacks(hideBarRun);
        handler.postDelayed(hideBarRun, 6000);
    }

    private boolean panelVisible() {
        return panel != null && panel.getVisibility() == View.VISIBLE;
    }

    private void showPanel() {
        if (panel == null) return;
        handler.removeCallbacks(hideBarRun);
        catAdapter.notifyDataSetChanged();
        chAdapter.notifyDataSetChanged();
        panel.setVisibility(View.VISIBLE);
        int pos = view.indexOf(cur);
        chList.requestFocus();
        chList.setSelection(Math.max(pos, 0));
        catList.setSelection(catSel);
    }

    private void hidePanel() {
        if (panel == null) return;
        panel.setVisibility(View.GONE);
        showBar(false);
    }

    // ------------------------------------------------------------ input
    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {
        if (live && e.getAction() == KeyEvent.ACTION_DOWN && !panelVisible()) {
            int k = e.getKeyCode();
            boolean barOn = bar != null && bar.getVisibility() == View.VISIBLE;
            if (k == KeyEvent.KEYCODE_CHANNEL_UP || k == KeyEvent.KEYCODE_DPAD_DOWN) {
                zap(1);
                return true;
            }
            if (k == KeyEvent.KEYCODE_CHANNEL_DOWN || k == KeyEvent.KEYCODE_DPAD_UP) {
                zap(-1);
                return true;
            }
            if (!barOn && (k == KeyEvent.KEYCODE_DPAD_CENTER || k == KeyEvent.KEYCODE_ENTER
                    || k == KeyEvent.KEYCODE_NUMPAD_ENTER)) {
                showBar(true);
                return true;
            }
            if (!barOn && (k == KeyEvent.KEYCODE_DPAD_LEFT || k == KeyEvent.KEYCODE_MENU)) {
                showPanel();
                return true;
            }
            if (barOn) scheduleHideBar();
        }
        return super.dispatchKeyEvent(e);
    }

    @Override
    public boolean dispatchTouchEvent(MotionEvent ev) {
        if (gestures != null) gestures.onTouchEvent(ev);
        return super.dispatchTouchEvent(ev);
    }

    private void hideSystemUi() {
        getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemUi();
    }

    // ------------------------------------------------------------ lifecycle
    @Override
    public void finish() {
        Intent d = new Intent();
        d.putStringArrayListExtra("favs", new ArrayList<>(favs));
        d.putStringArrayListExtra("watched", new ArrayList<>(watched));
        if (lastError != null) d.putExtra("error", lastError);
        setResult(RESULT_OK, d);
        super.finish();
    }

    @Override
    protected void onStop() {
        super.onStop();
        if (player != null) player.pause();
    }

    @Override
    protected void onStart() {
        super.onStart();
        if (player != null) player.play();
    }

    @Override
    protected void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        if (player != null) {
            player.release();
            player = null;
        }
        super.onDestroy();
    }
}
