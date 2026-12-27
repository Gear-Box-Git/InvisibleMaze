package app.invisiblemaze.game;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.window.OnBackInvokedDispatcher;

/** The built game (copied to assets/game) on the whole screen. */
public class MainActivity extends Activity {
    /** The oldest browser engine the built game runs on, as set by Vite's default target. */
    private static final int OLDEST_ENGINE = 111;
    /** People stand still to think, so the screen stays on this long after the last touch. */
    private static final long AWAKE = 5 * 60 * 1000;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable maySleep = () -> getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    /** When the engine last crashed. Outlives the activity, which is opened again after a crash. */
    private static long lastCrash = -AWAKE;
    private WebView web;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::back);
        }
        if (engineVersion() < OLDEST_ENGINE) {
            askForUpdate();
            return;
        }
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.panel));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        // The labels on the map are laid out for this size.
        s.setTextZoom(100);
        web.setWebViewClient(new Client());
        web.addJavascriptInterface(new Bridge(this), "MazeAndroid");

        FrameLayout root = new FrameLayout(this);
        root.addView(web);
        setContentView(root);
        fillScreen(root);
        web.loadUrl(GameFiles.HOME);
        web.requestFocus();
        onUserInteraction();
    }

    private void fillScreen(View root) {
        WindowManager.LayoutParams look = getWindow().getAttributes();
        if (Build.VERSION.SDK_INT >= 28) {
            look.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(look);
        }
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            // Keep the box for a friend's code above the keyboard.
            root.setOnApplyWindowInsetsListener((v, insets) -> {
                v.setPadding(0, 0, 0, insets.getInsets(WindowInsets.Type.ime()).bottom);
                return insets;
            });
        } else {
            getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_PAN);
        }
        hideBars();
    }

    @SuppressWarnings("deprecation")
    private void hideBars() {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController bars = getWindow().getDecorView().getWindowInsetsController();
            if (bars == null) return;
            bars.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            bars.hide(WindowInsets.Type.systemBars());
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused && web != null) hideBars();
    }

    @Override
    public void onUserInteraction() {
        if (web == null) return;
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        handler.removeCallbacks(maySleep);
        handler.postDelayed(maySleep, AWAKE);
    }

    // The page then counts as hidden: the garden pauses and the music stops.
    @Override
    protected void onPause() {
        if (web != null) web.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.onResume();
    }

    @Override
    protected void onDestroy() {
        handler.removeCallbacks(maySleep);
        if (web != null) {
            ((FrameLayout) web.getParent()).removeView(web);
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }

    /** Before Android 13. */
    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        back();
    }

    /** Back is the game's Esc: pause while playing, one screen back in the menus. From the title it leaves. */
    private void back() {
        if (web == null) {
            finish();
            return;
        }
        web.evaluateJavascript("!window.atTitle || window.atTitle()", leave -> {
            if (web == null || !"false".equals(leave)) {
                moveTaskToBack(true);
                return;
            }
            web.dispatchKeyEvent(new KeyEvent(KeyEvent.ACTION_DOWN, KeyEvent.KEYCODE_ESCAPE));
            web.dispatchKeyEvent(new KeyEvent(KeyEvent.ACTION_UP, KeyEvent.KEYCODE_ESCAPE));
        });
    }

    private static int engineVersion() {
        PackageInfo engine = WebView.getCurrentWebViewPackage();
        if (engine == null || engine.versionName == null) return 0;
        try {
            return Integer.parseInt(engine.versionName.split("\\.")[0]);
        } catch (NumberFormatException e) {
            // An engine that counts in its own way: let it try.
            return OLDEST_ENGINE;
        }
    }

    private void askForUpdate() {
        new AlertDialog.Builder(this)
                .setTitle(R.string.old_browser_title)
                .setMessage(R.string.old_browser_text)
                .setPositiveButton(R.string.update, (d, w) -> {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=com.google.android.webview")));
                    } catch (ActivityNotFoundException e) {
                        // No app store here.
                    }
                })
                .setNegativeButton(R.string.close, null)
                .setOnDismissListener(d -> finish())
                .show();
    }

    private class Client extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            return GameFiles.answer(getAssets(), request.getUrl());
        }

        /** Nothing but the game is ever opened in this window. */
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            return !GameFiles.isGame(request.getUrl());
        }

        /**
         * Android took the memory back, or the engine crashed: open the game again. Stars are already saved.
         * A second crash soon after would only go round in circles.
         */
        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            long now = SystemClock.elapsedRealtime();
            boolean again = detail.didCrash() && now - lastCrash < AWAKE;
            if (detail.didCrash()) lastCrash = now;
            if (again) {
                ((FrameLayout) view.getParent()).removeView(view);
                view.destroy();
                web = null;
                askForUpdate();
            } else {
                recreate();
            }
            return true;
        }
    }
}
