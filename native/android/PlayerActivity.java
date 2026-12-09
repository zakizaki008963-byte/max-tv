package __PACKAGE__;

import android.graphics.Color;
import android.graphics.Typeface;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.GestureDetector;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.TextView;

import androidx.appcompat.app.AppCompatActivity;
import androidx.media3.common.MediaItem;
import androidx.media3.common.MimeTypes;
import androidx.media3.common.PlaybackException;
import androidx.media3.common.Player;
import androidx.media3.datasource.DefaultHttpDataSource;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory;
import androidx.media3.ui.PlayerView;

import java.util.ArrayList;

/**
 * Full-screen native player (ExoPlayer): HLS, MPEG-TS, MP4... no CORS, http allowed.
 * Remote: Up/Down or CH+/CH- = zap, OK = controls, Back = close.
 * Phone: swipe up/down = zap.
 */
public class PlayerActivity extends AppCompatActivity {

    public static ArrayList<String> urls = new ArrayList<>();
    public static ArrayList<String> names = new ArrayList<>();

    private static final String UA = "VLC/3.0.20 LibVLC/3.0.20";
    private static final int MAX_RETRIES = 3;

    private ExoPlayer player;
    private PlayerView playerView;
    private TextView titleView;
    private TextView statusView;
    private int index = 0;
    private int retries = 0;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable hideTitle = new Runnable() {
        @Override
        public void run() {
            titleView.setVisibility(View.GONE);
        }
    };
    private GestureDetector gestures;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (urls == null || urls.isEmpty()) {
            finish();
            return;
        }
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        hideSystemUi();

        index = Math.max(0, Math.min(getIntent().getIntExtra("index", 0), urls.size() - 1));

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);

        playerView = new PlayerView(this);
        playerView.setUseController(true);
        playerView.setControllerShowTimeoutMs(4000);
        playerView.setShowBuffering(PlayerView.SHOW_BUFFERING_ALWAYS);
        root.addView(playerView, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));

        titleView = new TextView(this);
        titleView.setTextColor(Color.WHITE);
        titleView.setTextSize(22f);
        titleView.setTypeface(Typeface.DEFAULT_BOLD);
        titleView.setShadowLayer(6f, 0f, 0f, Color.BLACK);
        titleView.setPadding(48, 36, 48, 36);
        titleView.setBackgroundColor(0x66000000);
        FrameLayout.LayoutParams tp = new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.WRAP_CONTENT, FrameLayout.LayoutParams.WRAP_CONTENT);
        tp.gravity = Gravity.TOP | Gravity.START;
        root.addView(titleView, tp);

        statusView = new TextView(this);
        statusView.setTextColor(Color.WHITE);
        statusView.setTextSize(18f);
        statusView.setGravity(Gravity.CENTER);
        statusView.setPadding(64, 32, 64, 32);
        statusView.setBackgroundColor(0xCC000000);
        statusView.setVisibility(View.GONE);
        FrameLayout.LayoutParams sp = new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.WRAP_CONTENT, FrameLayout.LayoutParams.WRAP_CONTENT);
        sp.gravity = Gravity.CENTER;
        root.addView(statusView, sp);

        setContentView(root);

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
            }
        });

        gestures = new GestureDetector(this, new GestureDetector.SimpleOnGestureListener() {
            @Override
            public boolean onFling(MotionEvent e1, MotionEvent e2, float vx, float vy) {
                if (e1 == null || e2 == null) return false;
                float dy = e2.getY() - e1.getY();
                float dx = e2.getX() - e1.getX();
                if (Math.abs(dy) > 180 && Math.abs(dy) > Math.abs(dx) * 1.5f) {
                    zap(dy < 0 ? 1 : -1);
                    return true;
                }
                return false;
            }
        });

        startChannel(index);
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

    private void startChannel(int i) {
        int n = urls.size();
        if (i < 0) i = n - 1;
        if (i >= n) i = 0;
        index = i;
        retries = 0;
        statusView.setVisibility(View.GONE);
        loadCurrent();
        String name = index < names.size() ? names.get(index) : "";
        titleView.setText(name);
        titleView.setVisibility(name.isEmpty() ? View.GONE : View.VISIBLE);
        handler.removeCallbacks(hideTitle);
        handler.postDelayed(hideTitle, 4000);
    }

    private void loadCurrent() {
        String url = urls.get(index);
        MediaItem.Builder b = new MediaItem.Builder().setUri(url);
        if (url.toLowerCase().contains(".m3u8")) {
            b.setMimeType(MimeTypes.APPLICATION_M3U8);
        }
        player.setMediaItem(b.build());
        player.prepare();
        player.play();
    }

    private void zap(int delta) {
        startChannel(index + delta);
    }

    private void handleError(PlaybackException error) {
        if (error.errorCode == PlaybackException.ERROR_CODE_BEHIND_LIVE_WINDOW) {
            player.seekToDefaultPosition();
            player.prepare();
            return;
        }
        if (retries < MAX_RETRIES) {
            retries++;
            statusView.setText("Reconnecting... (" + retries + "/" + MAX_RETRIES + ")");
            statusView.setVisibility(View.VISIBLE);
            handler.postDelayed(new Runnable() {
                @Override
                public void run() {
                    if (player != null) loadCurrent();
                }
            }, 1500);
            return;
        }
        statusView.setText("\u062a\u0639\u0630\u0651\u0631 \u062a\u0634\u063a\u064a\u0644 \u0647\u0630\u0647 \u0627\u0644\u0642\u0646\u0627\u0629\n(" + error.getErrorCodeName() + ")\n\n\u2191\u2193");
        statusView.setVisibility(View.VISIBLE);
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {
        if (e.getAction() == KeyEvent.ACTION_DOWN) {
            int k = e.getKeyCode();
            boolean controls = playerView != null && playerView.isControllerFullyVisible();
            if (k == KeyEvent.KEYCODE_CHANNEL_UP || (k == KeyEvent.KEYCODE_DPAD_DOWN && !controls)) {
                zap(1);
                return true;
            }
            if (k == KeyEvent.KEYCODE_CHANNEL_DOWN || (k == KeyEvent.KEYCODE_DPAD_UP && !controls)) {
                zap(-1);
                return true;
            }
        }
        return super.dispatchKeyEvent(e);
    }

    @Override
    public boolean dispatchTouchEvent(MotionEvent ev) {
        if (gestures != null) gestures.onTouchEvent(ev);
        return super.dispatchTouchEvent(ev);
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemUi();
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
