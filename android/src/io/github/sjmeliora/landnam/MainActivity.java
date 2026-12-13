package io.github.sjmeliora.landnam;

import android.app.Activity;
import android.os.Bundle;
import android.util.Log;
import android.view.View;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.HashMap;
import java.util.Map;

/**
 * 웹으로 만든 게임을 화면 가득 띄운다 (DP-9).
 * 게임 파일은 앱 안(assets/www)에 들어 있고, 아래의 주소로 온 요청을 가로채서 그 파일을 내준다.
 * 주소를 file:// 이 아니라 https:// 로 두는 이유는, 그래야 저장소와 모듈 스크립트가 브라우저에서와 똑같이 동작하기 때문이다.
 */
public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    /** 웹 빌드의 기준 경로(vite.config.ts의 base)와 같아야 한다. */
    private static final String BASE = "/landnam/";

    /** 문제가 생겼을 때 `adb logcat -s landnam`으로 본다. */
    private static final String TAG = "landnam";

    private static final Map<String, String> MIME = new HashMap<>();

    static {
        MIME.put("html", "text/html");
        MIME.put("js", "text/javascript");
        MIME.put("css", "text/css");
        MIME.put("json", "application/json");
        MIME.put("webmanifest", "application/manifest+json");
        MIME.put("webp", "image/webp");
        MIME.put("png", "image/png");
        MIME.put("jpg", "image/jpeg");
        MIME.put("svg", "image/svg+xml");
        MIME.put("ogg", "audio/ogg");
        MIME.put("mp3", "audio/mpeg");
        MIME.put("woff2", "font/woff2");
    }

    private WebView web;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        // 지켜보는 게임이라서, 손을 대지 않아도 화면이 꺼지지 않게 한다.
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        web = new WebView(this);
        web.setBackgroundColor(0xFF2F3B2A);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        // 폰의 글자 크기 설정이 화면 배치를 깨지 않게, 글자 크기는 게임이 정한 대로 둔다.
        settings.setTextZoom(100);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                if (!HOST.equals(request.getUrl().getHost())) return null;
                String path = request.getUrl().getPath();
                if (path == null || !path.startsWith(BASE)) return notFound();
                String file = path.substring(BASE.length());
                if (file.isEmpty()) file = "index.html";
                String ext = file.substring(file.lastIndexOf('.') + 1);
                String mime = MIME.get(ext);
                try {
                    return new WebResourceResponse(mime != null ? mime : "application/octet-stream",
                            mime != null && (mime.startsWith("text/") || mime.endsWith("json")) ? "utf-8" : null,
                            getAssets().open("www/" + file));
                } catch (IOException e) {
                    Log.w(TAG, "앱 안에 없는 파일: " + file);
                    return notFound();
                }
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                Log.w(TAG, "불러오지 못함: " + request.getUrl() + " (" + error.getDescription() + ")");
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                Log.i(TAG, "페이지를 불러옴: " + url + " / " + view.getSettings().getUserAgentString());
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(ConsoleMessage message) {
                Log.i(TAG, message.messageLevel() + " " + message.message() + " (" + message.sourceId() + ":" + message.lineNumber() + ")");
                return true;
            }
        });
        setContentView(web);
        if (saved == null) web.loadUrl("https://" + HOST + BASE);
        else web.restoreState(saved);
    }

    private static WebResourceResponse notFound() {
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", new HashMap<String, String>(),
                new ByteArrayInputStream(new byte[0]));
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) hideBars();
    }

    /** 상태 표시줄과 아래쪽 버튼을 숨긴다. 화면 가장자리를 쓸면 잠깐 나왔다가 다시 숨는다. */
    @SuppressWarnings("deprecation")
    private void hideBars() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @Override
    protected void onPause() {
        super.onPause();
        web.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }
}
