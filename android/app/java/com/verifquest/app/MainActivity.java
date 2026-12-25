package com.verifquest.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.provider.MediaStore;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/**
 * VerifQuest Android shell.
 *
 * The web app is bundled in assets/www (copied from the Vite build by
 * android/build-apk.mjs) and served to the WebView from the virtual origin
 * https://appassets.local/ via shouldInterceptRequest(). Using a real
 * https origin (instead of file://) means ES modules, localStorage, the async
 * clipboard and other secure-context APIs all behave exactly like on the web,
 * while the app stays completely offline (no INTERNET permission).
 */
public class MainActivity extends Activity {

    private static final String APP_HOST = "appassets.local";
    private static final String START_URL = "https://appassets.local/index.html";
    private static final int FILE_CHOOSER_REQUEST = 4711;
    private static final String CHROME_BG = "#050910";

    private WebView webView;
    private ValueCallback<Uri[]> filePathCallback;

    /** Injected into every page: route target=_blank / window.open external links through the WebView. */
    private static final String BRIDGE_JS =
            "(function(){"
            + "if (window.__vqNativeLinks) return; window.__vqNativeLinks = true;"
            + "function ext(href){ return typeof href === 'string' && /^https?:\\/\\//i.test(href); }"
            + "document.addEventListener('click', function(e){"
            + "  var el = e.target;"
            + "  while (el && el !== document && !(el.tagName === 'A')) el = el.parentNode;"
            + "  if (!el || el.tagName !== 'A') return;"
            + "  var href = el.getAttribute('href') || '';"
            + "  if (ext(href)) { e.preventDefault(); window.location.href = href; }"
            + "}, true);"
            + "var nativeOpen = window.open;"
            + "window.open = function(u){ if (ext(String(u))) { window.location.href = String(u); return null; }"
            + "  return nativeOpen ? nativeOpen.apply(window, arguments) : null; };"
            + "})();";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        Window window = getWindow();
        int chrome = Color.parseColor(CHROME_BG);
        window.setStatusBarColor(chrome);
        window.setNavigationBarColor(chrome);

        webView = new WebView(this);
        webView.setBackgroundColor(chrome);

        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(true);
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setSupportMultipleWindows(false);
        s.setMediaPlaybackRequiresUserGesture(true);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setSupportZoom(false);
        s.setTextZoom(100);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setUserAgentString(s.getUserAgentString() + " VerifQuestAndroid/1.0");

        webView.addJavascriptInterface(new Bridge(), "VerifQuestAndroid");

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (uri != null && "https".equals(uri.getScheme()) && APP_HOST.equals(uri.getHost())) {
                    return serveAsset(uri.getPath());
                }
                return null;
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (uri == null) return true;
                String scheme = uri.getScheme();
                if ("https".equals(scheme) && APP_HOST.equals(uri.getHost())) {
                    return false; // stay inside the app (hash routes, assets)
                }
                if ("http".equals(scheme) || "https".equals(scheme)) {
                    openExternal(uri);
                    return true;
                }
                return true;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                view.evaluateJavascript(BRIDGE_JS, null);
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (filePathCallback != null) {
                    filePathCallback.onReceiveValue(null);
                }
                filePathCallback = callback;
                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("*/*");
                try {
                    startActivityForResult(intent, FILE_CHOOSER_REQUEST);
                } catch (ActivityNotFoundException e) {
                    filePathCallback = null;
                    Toast.makeText(MainActivity.this, "No file picker available", Toast.LENGTH_SHORT).show();
                    return false;
                }
                return true;
            }
        });

        setContentView(webView);

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState);
        } else {
            webView.loadUrl(START_URL);
        }
    }

    /* ─────────────────────────── Asset serving ─────────────────────────── */

    private WebResourceResponse serveAsset(String path) {
        if (path == null || path.isEmpty() || "/".equals(path)) {
            path = "/index.html";
        }
        if (path.startsWith("/api/")) {
            // No disk-sync server inside the APK: the web app stores progress in localStorage.
            return new WebResourceResponse(
                    "application/json", "utf-8", 404, "Not Found",
                    new HashMap<String, String>(),
                    new ByteArrayInputStream("{\"ok\":false,\"progress\":null,\"error\":\"No disk API in the Android app\"}".getBytes(StandardCharsets.UTF_8)));
        }

        String rel = path.startsWith("/") ? path.substring(1) : path;
        if (rel.contains("..")) {
            return textResponse(403, "Forbidden");
        }
        try {
            InputStream in = getAssets().open("www/" + rel);
            String mime = mimeFor(rel);
            String encoding = isText(mime) ? "utf-8" : null;
            return new WebResourceResponse(mime, encoding, 200, "OK", cacheHeaders(), in);
        } catch (IOException e) {
            // Extension-less path → let the hash router handle it from index.html.
            if (!rel.contains(".")) {
                try {
                    return new WebResourceResponse("text/html", "utf-8", 200, "OK", cacheHeaders(), getAssets().open("www/index.html"));
                } catch (IOException ignored) {
                    /* fall through to 404 */
                }
            }
            return textResponse(404, "Not found");
        }
    }

    private static Map<String, String> cacheHeaders() {
        Map<String, String> headers = new HashMap<>();
        headers.put("Cache-Control", "no-cache");
        headers.put("X-Content-Type-Options", "nosniff");
        return headers;
    }

    private static WebResourceResponse textResponse(int status, String message) {
        return new WebResourceResponse("text/plain", "utf-8", status, status == 403 ? "Forbidden" : "Not Found",
                new HashMap<String, String>(), new ByteArrayInputStream(message.getBytes(StandardCharsets.UTF_8)));
    }

    private static boolean isText(String mime) {
        return mime.startsWith("text/") || mime.endsWith("json") || mime.endsWith("javascript") || mime.endsWith("xml") || mime.endsWith("svg+xml");
    }

    private static String mimeFor(String path) {
        String p = path.toLowerCase(Locale.ROOT);
        if (p.endsWith(".html") || p.endsWith(".htm")) return "text/html";
        if (p.endsWith(".js") || p.endsWith(".mjs")) return "text/javascript";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".json") || p.endsWith(".map")) return "application/json";
        if (p.endsWith(".webmanifest")) return "application/manifest+json";
        if (p.endsWith(".svg")) return "image/svg+xml";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".jpg") || p.endsWith(".jpeg")) return "image/jpeg";
        if (p.endsWith(".gif")) return "image/gif";
        if (p.endsWith(".webp")) return "image/webp";
        if (p.endsWith(".ico")) return "image/x-icon";
        if (p.endsWith(".woff2")) return "font/woff2";
        if (p.endsWith(".woff")) return "font/woff";
        if (p.endsWith(".ttf")) return "font/ttf";
        if (p.endsWith(".txt")) return "text/plain";
        return "application/octet-stream";
    }

    /* ──────────────────────────── Navigation ───────────────────────────── */

    private void openExternal(Uri uri) {
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, uri);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(intent);
        } catch (ActivityNotFoundException e) {
            Toast.makeText(this, "No browser available to open this link", Toast.LENGTH_SHORT).show();
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == FILE_CHOOSER_REQUEST) {
            if (filePathCallback != null) {
                Uri[] results = null;
                if (resultCode == RESULT_OK && data != null) {
                    ClipData clip = data.getClipData();
                    if (clip != null && clip.getItemCount() > 0) {
                        results = new Uri[clip.getItemCount()];
                        for (int i = 0; i < clip.getItemCount(); i++) {
                            results[i] = clip.getItemAt(i).getUri();
                        }
                    } else if (data.getData() != null) {
                        results = new Uri[] { data.getData() };
                    }
                }
                filePathCallback.onReceiveValue(results);
                filePathCallback = null;
            }
            return;
        }
        super.onActivityResult(requestCode, resultCode, data);
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        if (webView != null) {
            webView.saveState(outState);
        }
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.removeJavascriptInterface("VerifQuestAndroid");
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }

    /* ──────────────────────── JS bridge (window.VerifQuestAndroid) ──────────────────────── */

    private class Bridge {

        @JavascriptInterface
        public String platform() {
            return "android";
        }

        @JavascriptInterface
        public boolean copyToClipboard(final String text) {
            try {
                final ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        try {
                            cm.setPrimaryClip(ClipData.newPlainText("VerifQuest", text == null ? "" : text));
                        } catch (Exception ignored) {
                            /* clipboard unavailable */
                        }
                    }
                });
                return true;
            } catch (Exception e) {
                return false;
            }
        }

        /** Writes the JSON backup to Downloads/VerifQuest/<filename> (no permissions needed on API 29+). */
        @JavascriptInterface
        public String exportBackup(String filename, String json) {
            try {
                String safe = (filename == null || filename.isEmpty())
                        ? "verifquest-backup.json"
                        : filename.replaceAll("[^A-Za-z0-9._-]", "_");
                if (!safe.endsWith(".json")) {
                    safe = safe + ".json";
                }
                ContentValues values = new ContentValues();
                values.put(MediaStore.MediaColumns.DISPLAY_NAME, safe);
                values.put(MediaStore.MediaColumns.MIME_TYPE, "application/json");
                values.put(MediaStore.MediaColumns.RELATIVE_PATH, "Download/VerifQuest");
                Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                if (uri == null) {
                    return null;
                }
                try (OutputStream os = getContentResolver().openOutputStream(uri)) {
                    if (os == null) {
                        return null;
                    }
                    os.write((json == null ? "{}" : json).getBytes(StandardCharsets.UTF_8));
                }
                return "Download/VerifQuest/" + safe;
            } catch (Exception e) {
                return null;
            }
        }
    }
}
