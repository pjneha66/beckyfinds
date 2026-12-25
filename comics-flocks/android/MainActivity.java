package dev.prahabrowser.comicsflocks;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.Message;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.util.Locale;

public class MainActivity extends Activity {
    private static final String HOME = "https://comics-flocks.prahabrowser.workers.dev/";
    private LinearLayout root;
    private WebView shelf, reader;
    private LinearLayout bar;
    private TextView domain;
    private ValueCallback<Uri[]> picker;

    private static boolean isReaderHost(String host) {
        if (host == null) return false;
        String lower = host.toLowerCase(Locale.ROOT);
        return lower.equals("readcomicsonline.ru") || lower.equals("www.readcomicsonline.ru")
                || lower.equals("cdn.readcomicsonline.ru")
                || lower.equals("batcave.biz") || lower.equals("www.batcave.biz")
                || lower.equals("challenges.cloudflare.com");
    }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        CookieManager.getInstance().setAcceptCookie(true);
        root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(0xfffff4d9);
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            v.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                    insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets.consumeSystemWindowInsets();
        });
        bar = new LinearLayout(this);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        Button close = new Button(this);
        close.setText("‹ Flocks");
        close.setOnClickListener(v -> closeReader());
        bar.addView(close);
        domain = new TextView(this);
        domain.setGravity(Gravity.CENTER);
        domain.setTextColor(0xff171717);
        bar.addView(domain, new LinearLayout.LayoutParams(0, -2, 1));
        Button refresh = new Button(this);
        refresh.setText("Reload");
        refresh.setOnClickListener(v -> {
            if (reader != null) reader.reload();
        });
        bar.addView(refresh);
        bar.setVisibility(View.GONE);
        root.addView(bar, -1, -2);
        shelf = browser(false);
        shelf.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (picker != null || !view.getUrl().startsWith(HOME)) return false;
                picker = callback;
                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                        .setType("*/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE, params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
                startActivityForResult(intent, 1);
                return true;
            }
        });
        setContentView(root);
        shelf.loadUrl(HOME + "?androidReader=1");
    }

    private WebView browser(boolean isReader) {
        WebView web = new WebView(this);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, true);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setBuiltInZoomControls(true);
        settings.setDisplayZoomControls(false);
        settings.setSupportMultipleWindows(isReader);
        if (isReader) {
            settings.setUseWideViewPort(true);
            settings.setLoadWithOverviewMode(true);
            settings.setUserAgentString(settings.getUserAgentString().replace("; wv)", ")"));
            web.setWebChromeClient(new WebChromeClient() {
                @Override public void onProgressChanged(WebView view, int progress) {
                    if (reader != view) return;
                    String url = view.getUrl();
                    String host = url == null ? null : Uri.parse(url).getHost();
                    if (host == null) return;
                    domain.setText(progress < 100 ? host + " · " + progress + "%" : host);
                }

                @Override public boolean onCreateWindow(WebView view, boolean isDialog, boolean isUserGesture, Message resultMsg) {
                    if (reader != view || resultMsg == null || !(resultMsg.obj instanceof WebView.WebViewTransport)) {
                        return false;
                    }
                    WebView transportView = new WebView(MainActivity.this);
                    transportView.setWebViewClient(new WebViewClient() {
                        private boolean routed;

                        private void routeAndDestroy(Uri target) {
                            if (routed) return;
                            routed = true;
                            if (target != null && "https".equals(target.getScheme()) && target.getUserInfo() == null
                                    && target.getPort() == -1 && isReaderHost(target.getHost()) && reader != null) {
                                reader.loadUrl(target.toString());
                            }
                            transportView.destroy();
                        }

                        @Override public boolean shouldOverrideUrlLoading(WebView child, WebResourceRequest req) {
                            routeAndDestroy(req.getUrl());
                            return true;
                        }

                        @Override public void onPageStarted(WebView child, String url, android.graphics.Bitmap favicon) {
                            routeAndDestroy(url == null ? null : Uri.parse(url));
                        }
                    });
                    ((WebView.WebViewTransport) resultMsg.obj).setWebView(transportView);
                    resultMsg.sendToTarget();
                    return true;
                }
            });
        }
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                if (!request.isForMainFrame()) return false;
                Uri url = request.getUrl();
                String host = url.getHost();
                if (!"https".equals(url.getScheme()) || host == null || url.getUserInfo() != null || url.getPort() != -1) return true;
                if (!isReader && url.toString().startsWith(HOME)) return false;
                if (isReaderHost(host)) {
                    if (!isReader) {
                        if (reader != null) closeReader();
                        reader = browser(true);
                        shelf.setVisibility(View.GONE);
                        bar.setVisibility(View.VISIBLE);
                        reader.loadUrl(url.toString());
                    }
                    domain.setText(host);
                    return !isReader;
                }
                if (!isReader && request.hasGesture()) {
                    Intent intent = new Intent(Intent.ACTION_VIEW, url);
                    try { startActivity(intent); } catch (android.content.ActivityNotFoundException ignored) {}
                }
                return true;
            }
        });
        root.addView(web, new LinearLayout.LayoutParams(-1, 0, 1));
        return web;
    }

    @Override protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        if (code != 1 || picker == null) return;
        Uri[] files = WebChromeClient.FileChooserParams.parseResult(result, data);
        if (files != null) for (Uri file : files) {
            if (!"content".equals(file.getScheme())) { files = null; break; }
        }
        picker.onReceiveValue(files);
        picker = null;
    }

    private void closeReader() {
        CookieManager.getInstance().flush();
        if (reader != null) {
            root.removeView(reader);
            reader.destroy();
            reader = null;
        }
        bar.setVisibility(View.GONE);
        shelf.setVisibility(View.VISIBLE);
    }

    @Override protected void onPause() {
        super.onPause();
        CookieManager.getInstance().flush();
    }

    @Override public void onBackPressed() {
        if (reader != null) {
            if (reader.canGoBack()) reader.goBack();
            else closeReader();
        } else if (shelf.canGoBack()) shelf.goBack();
        else super.onBackPressed();
    }

    @Override protected void onDestroy() {
        if (reader != null) closeReader();
        root.removeView(shelf);
        shelf.destroy();
        super.onDestroy();
    }
}
