package com.myrun.app;

import android.Manifest;
import android.app.Activity;
import android.content.ContentValues;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Matrix;
import android.media.ExifInterface;
import android.content.ClipData;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;
import android.view.View;
import android.webkit.GeolocationPermissions;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.core.content.FileProvider;
import androidx.webkit.WebViewAssetLoader;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.BufferedOutputStream;
import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.Locale;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import java.util.zip.ZipOutputStream;

public class MainActivity extends Activity {
    static final int RC_PERM = 1, RC_FILE = 2, RC_MEDIA = 3, RC_RESTORE = 4;
    static MainActivity inst;
    WebView web;
    ValueCallback<Uri[]> fileCb;
    Uri camUri;
    File camFile;
    String mediaAct;
    File mediaCam;
    Uri mediaCamUri;
    boolean mediaCamVideo;
    boolean pendingStart, pendingCues, pendingMiles;
    String pendingType = "Walk";

    /** Run a snippet of JavaScript in the page (used by the music notification buttons). */
    static void js(final String code) {
        final MainActivity a = inst;
        if (a != null && a.web != null) a.runOnUiThread(() -> a.web.evaluateJavascript(code, null));
    }

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        inst = this;
        web = new WebView(this);
        web.setBackgroundColor(0);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setGeolocationEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false); // lets the next song start by itself
        s.setUserAgentString(s.getUserAgentString() + " MyRun/3.0");

        final WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .addPathHandler("/media/", new WebViewAssetLoader.InternalStoragePathHandler(this, mediaRoot()))
                .build();
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return loader.shouldInterceptRequest(r.getUrl());
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback cb) {
                cb.invoke(origin, true, false);
            }

            @Override
            public boolean onShowFileChooser(WebView w, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (fileCb != null) fileCb.onReceiveValue(null);
                fileCb = cb;
                camUri = null;
                camFile = null;
                boolean multi = p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE;
                ArrayList<String> mimes = new ArrayList<>();
                boolean onlyMime = true;
                String[] acc = p.getAcceptTypes();
                if (acc != null) {
                    for (String t : acc) {
                        if (t == null || t.isEmpty()) continue;
                        if (t.contains("/")) mimes.add(t);
                        else if (t.equals(".mp3")) mimes.add("audio/mpeg");
                        else onlyMime = false; // .gpx / .json etc: don't filter by mime
                    }
                }
                Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("*/*");
                if (onlyMime && !mimes.isEmpty()) i.putExtra(Intent.EXTRA_MIME_TYPES, mimes.toArray(new String[0]));
                if (multi) i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                try {
                    startActivityForResult(i, RC_FILE);
                } catch (Exception e) {
                    fileCb = null;
                    return false;
                }
                return true;
            }
        });
        web.addJavascriptInterface(new Bridge(), "Android");
        web.loadUrl("https://appassets.androidplatform.net/assets/index.html");

        if (!hasLoc()) ask();
    }

    @Override
    protected void onDestroy() {
        inst = null;
        MusicService.stop(); // the page (and its audio) is gone, so don't leave a stale notification
        super.onDestroy();
    }

    boolean hasLoc() {
        return checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    void ask() {
        ArrayList<String> p = new ArrayList<>();
        p.add(Manifest.permission.ACCESS_FINE_LOCATION);
        p.add(Manifest.permission.ACCESS_COARSE_LOCATION);
        if (Build.VERSION.SDK_INT >= 29) p.add(Manifest.permission.ACTIVITY_RECOGNITION);
        if (Build.VERSION.SDK_INT >= 33) p.add(Manifest.permission.POST_NOTIFICATIONS);
        requestPermissions(p.toArray(new String[0]), RC_PERM);
    }

    @Override
    public void onRequestPermissionsResult(int rc, String[] perms, int[] res) {
        super.onRequestPermissionsResult(rc, perms, res);
        if (rc == RC_PERM && hasLoc() && pendingStart) {
            pendingStart = false;
            startSvc();
        }
    }

    void startSvc() {
        Intent i = new Intent(this, TrackerService.class)
                .putExtra("type", pendingType).putExtra("cues", pendingCues).putExtra("miles", pendingMiles);
        if (Build.VERSION.SDK_INT >= 26) startForegroundService(i);
        else startService(i);
    }

    void send(String action) {
        runOnUiThread(() -> startService(new Intent(this, TrackerService.class).setAction(action)));
    }

    @Override
    protected void onActivityResult(int rc, int res, Intent d) {
        super.onActivityResult(rc, res, d);
        if (rc == RC_FILE && fileCb != null) {
            ArrayList<Uri> list = new ArrayList<>();
            if (res == RESULT_OK && d != null) {
                if (d.getClipData() != null) {
                    for (int k = 0; k < d.getClipData().getItemCount(); k++) list.add(d.getClipData().getItemAt(k).getUri());
                } else if (d.getData() != null) {
                    list.add(d.getData());
                }
            }
            fileCb.onReceiveValue(list.isEmpty() ? null : list.toArray(new Uri[0]));
            fileCb = null;
        } else if (rc == RC_MEDIA) {
            handleMediaResult(res, d);
        } else if (rc == RC_RESTORE && res == RESULT_OK && d != null && d.getData() != null) {
            restoreFrom(d.getData());
        }
    }

    /* ---------------- photos & videos attached to activities ---------------- */
    File mediaRoot() {
        File d = new File(getFilesDir(), "media");
        d.mkdirs();
        return d;
    }

    void copyUri(Uri u, File out) throws IOException {
        try (InputStream in = getContentResolver().openInputStream(u); OutputStream o = new FileOutputStream(out)) {
            byte[] buf = new byte[65536];
            int n;
            while ((n = in.read(buf)) > 0) o.write(buf, 0, n);
        }
    }

    /** Re-encode a picture as a sensible-size JPEG (fixes rotation, and HEIC files the page can't show). */
    void saveJpeg(Uri u, File out) throws IOException {
        BitmapFactory.Options o = new BitmapFactory.Options();
        o.inJustDecodeBounds = true;
        try (InputStream in = getContentResolver().openInputStream(u)) { BitmapFactory.decodeStream(in, null, o); }
        int sample = 1;
        while (Math.max(o.outWidth, o.outHeight) / sample > 2400) sample *= 2;
        o.inJustDecodeBounds = false;
        o.inSampleSize = sample;
        Bitmap b;
        try (InputStream in = getContentResolver().openInputStream(u)) { b = BitmapFactory.decodeStream(in, null, o); }
        if (b == null) throw new IOException("decode");
        int rot = 0;
        try (InputStream in = getContentResolver().openInputStream(u)) {
            int ori = new ExifInterface(in).getAttributeInt(ExifInterface.TAG_ORIENTATION, 1);
            if (ori == 6) rot = 90; else if (ori == 3) rot = 180; else if (ori == 8) rot = 270;
        } catch (Exception ignored) {}
        if (rot != 0) {
            Matrix m = new Matrix();
            m.postRotate(rot);
            b = Bitmap.createBitmap(b, 0, 0, b.getWidth(), b.getHeight(), m, true);
        }
        try (FileOutputStream f = new FileOutputStream(out)) { b.compress(Bitmap.CompressFormat.JPEG, 86, f); }
    }

    void handleMediaResult(int res, Intent d) {
        final String act = mediaAct;
        final File cam = mediaCam;
        final Uri camUri = mediaCamUri;
        final boolean camVideo = mediaCamVideo;
        mediaCam = null;
        mediaCamUri = null;
        if (act == null || res != RESULT_OK) { if (cam != null) cam.delete(); return; }
        final ArrayList<Uri> uris = new ArrayList<>();
        if (cam != null) {
            if (cam.length() > 0) uris.add(camUri);
        } else if (d != null) {
            if (d.getClipData() != null) {
                for (int k = 0; k < d.getClipData().getItemCount(); k++) uris.add(d.getClipData().getItemAt(k).getUri());
            } else if (d.getData() != null) {
                uris.add(d.getData());
            }
        }
        new Thread(() -> {
            JSONArray arr = new JSONArray();
            File dir = new File(mediaRoot(), act);
            dir.mkdirs();
            for (Uri u : uris) {
                try {
                    String mime = getContentResolver().getType(u);
                    if (mime == null) mime = cam != null ? (camVideo ? "video/mp4" : "image/jpeg") : "application/octet-stream";
                    boolean vid = mime.startsWith("video");
                    if (!vid && !mime.startsWith("image")) continue;
                    String id = Long.toString(System.currentTimeMillis()) + arr.length();
                    String ext = "jpg";
                    if (vid) ext = mime.contains("webm") ? "webm" : mime.contains("3gpp") ? "3gp" : "mp4";
                    String fn = id + "." + ext;
                    File out = new File(dir, fn);
                    if (vid) copyUri(u, out); else saveJpeg(u, out);
                    JSONObject o = new JSONObject();
                    o.put("id", id);
                    o.put("file", fn);
                    o.put("kind", vid ? "video" : "photo");
                    o.put("mime", vid ? mime : "image/jpeg");
                    o.put("size", out.length());
                    arr.put(o);
                } catch (Exception ignored) {}
            }
            if (cam != null) cam.delete();
            final String js = "window.__media(" + JSONObject.quote(act) + "," + arr.toString() + ")";
            runOnUiThread(() -> web.evaluateJavascript(js, null));
        }).start();
    }

    /* ---------------- backup / restore (zip: data.json + media/<activity>/<file>) ---------------- */
    static String readAll(InputStream in) throws IOException {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        byte[] b = new byte[65536];
        int n;
        while ((n = in.read(b)) > 0) o.write(b, 0, n);
        return o.toString("UTF-8");
    }

    void restoreFrom(final Uri u) {
        new Thread(() -> {
            String text = null;
            try (InputStream raw = getContentResolver().openInputStream(u); BufferedInputStream in = new BufferedInputStream(raw)) {
                in.mark(4);
                int b0 = in.read(), b1 = in.read();
                in.reset();
                if (b0 == 'P' && b1 == 'K') {
                    ZipInputStream z = new ZipInputStream(in);
                    ZipEntry e;
                    while ((e = z.getNextEntry()) != null) {
                        String n = e.getName();
                        if (n.equals("data.json")) {
                            text = readAll(z);
                        } else if (n.startsWith("media/") && !e.isDirectory()) {
                            String[] p = n.split("/");
                            if (p.length == 3 && !p[1].isEmpty() && !p[2].isEmpty() && !p[1].contains("..") && !p[2].contains("..")) {
                                File dir = new File(mediaRoot(), p[1]);
                                dir.mkdirs();
                                try (OutputStream o = new FileOutputStream(new File(dir, p[2]))) {
                                    byte[] buf = new byte[65536];
                                    int k;
                                    while ((k = z.read(buf)) > 0) o.write(buf, 0, k);
                                }
                            }
                        }
                    }
                } else {
                    text = readAll(in);
                }
            } catch (Exception ex) {
                text = null;
            }
            final String t = text;
            runOnUiThread(() -> web.evaluateJavascript(
                    t == null ? "toast('Couldn\u2019t read that backup')" : "window.__restore(" + JSONObject.quote(t) + ")", null));
        }).start();
    }

    @Override
    public void onBackPressed() {
        // let the page close its own screens first; otherwise keep everything running in the background
        web.evaluateJavascript("(window.__back?window.__back():false)", v -> {
            if (!"true".equals(v)) moveTaskToBack(true);
        });
    }

    class Bridge {
        @JavascriptInterface public void start(String type, boolean cues, boolean miles) {
            runOnUiThread(() -> {
                pendingType = type; pendingCues = cues; pendingMiles = miles;
                if (hasLoc()) startSvc();
                else { pendingStart = true; ask(); }
            });
        }
        @JavascriptInterface public void pause() { TrackerService.pause(); send("PAUSE"); }
        @JavascriptInterface public void resume() { TrackerService.resume(); send("RESUME"); }
        @JavascriptInterface public void stop() { TrackerService.reset(); send("STOP"); }
        @JavascriptInterface public String state() { return TrackerService.state(); }
        @JavascriptInterface public String fixes(int from) { return TrackerService.fixes(from); }
        @JavascriptInterface public void setNav(String json) { TrackerService.setNav(json); }

        @JavascriptInterface public void music(String title, boolean playing) { MusicService.update(MainActivity.this, title, playing); }
        @JavascriptInterface public void musicStop() { MusicService.stop(); }

        @JavascriptInterface public void openUrl(String url) {
            if (url == null || !(url.startsWith("https://") || url.startsWith("mailto:"))) return;
            runOnUiThread(() -> {
                try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); } catch (Exception ignored) {}
            });
        }


        /** Add photos/videos to an activity: mode = "photo" | "video" | "gallery". Files are copied into app storage. */
        @JavascriptInterface public void addMedia(final String actId, final String mode) {
            runOnUiThread(() -> {
                mediaAct = actId;
                mediaCam = null;
                try {
                    Intent i;
                    if ("photo".equals(mode) || "video".equals(mode)) {
                        mediaCamVideo = "video".equals(mode);
                        mediaCam = File.createTempFile(mediaCamVideo ? "video_" : "photo_", mediaCamVideo ? ".mp4" : ".jpg", getCacheDir());
                        mediaCamUri = FileProvider.getUriForFile(MainActivity.this, getPackageName() + ".fp", mediaCam);
                        i = new Intent(mediaCamVideo ? MediaStore.ACTION_VIDEO_CAPTURE : MediaStore.ACTION_IMAGE_CAPTURE)
                                .putExtra(MediaStore.EXTRA_OUTPUT, mediaCamUri)
                                .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        i.setClipData(ClipData.newRawUri("", mediaCamUri));
                    } else {
                        i = new Intent(Intent.ACTION_GET_CONTENT);
                        i.addCategory(Intent.CATEGORY_OPENABLE);
                        i.setType("*/*");
                        i.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"image/*", "video/*"});
                        i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                    }
                    startActivityForResult(i, RC_MEDIA);
                } catch (Exception e) {
                    String why = e.getClass().getSimpleName().replaceAll("[^A-Za-z]", "");
                    web.evaluateJavascript("toast('Couldn\u2019t open the camera or gallery (" + why + ")')", null);
                }
            });
        }

        @JavascriptInterface public void deleteMedia(String act, String file) {
            if (act == null || file == null || act.contains("..") || file.contains("..") || file.contains("/")) return;
            new File(new File(mediaRoot(), act), file).delete();
        }

        @JavascriptInterface public void deleteActMedia(String act) {
            if (act == null || act.contains("..") || act.contains("/")) return;
            File d = new File(mediaRoot(), act);
            File[] fs = d.listFiles();
            if (fs != null) for (File f : fs) f.delete();
            d.delete();
        }

        /** Build one .zip with data.json plus every saved photo/video, then open the share sheet. */
        @JavascriptInterface public void exportBackup(final String json) {
            new Thread(() -> {
                try {
                    File dir = new File(getCacheDir(), "exports");
                    dir.mkdirs();
                    String stamp = new java.text.SimpleDateFormat("yyyyMMdd-HHmm", Locale.US).format(new java.util.Date());
                    File zip = new File(dir, "MyRun-backup-" + stamp + ".zip");
                    try (ZipOutputStream z = new ZipOutputStream(new BufferedOutputStream(new FileOutputStream(zip)))) {
                        z.putNextEntry(new ZipEntry("data.json"));
                        z.write(json.getBytes("UTF-8"));
                        z.closeEntry();
                        File[] acts = mediaRoot().listFiles();
                        if (acts != null) for (File a : acts) {
                            File[] fs = a.listFiles();
                            if (fs == null) continue;
                            for (File f : fs) {
                                z.putNextEntry(new ZipEntry("media/" + a.getName() + "/" + f.getName()));
                                try (InputStream in = new FileInputStream(f)) {
                                    byte[] b = new byte[65536];
                                    int n;
                                    while ((n = in.read(b)) > 0) z.write(b, 0, n);
                                }
                                z.closeEntry();
                            }
                        }
                    }
                    Uri u = FileProvider.getUriForFile(MainActivity.this, getPackageName() + ".fp", zip);
                    Intent i = new Intent(Intent.ACTION_SEND).setType("application/zip")
                            .putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    runOnUiThread(() -> startActivity(Intent.createChooser(i, "Save your MyRun backup")));
                } catch (Exception e) {
                    js("toast('Backup failed')");
                }
            }).start();
        }

        @JavascriptInterface public void importBackup() {
            runOnUiThread(() -> {
                Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("*/*");
                try { startActivityForResult(i, RC_RESTORE); } catch (Exception ignored) {}
            });
        }

        @JavascriptInterface public void battery() {
            runOnUiThread(() -> {
                try {
                    startActivity(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,
                            Uri.parse("package:" + getPackageName())));
                } catch (Exception e) {
                    startActivity(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS));
                }
            });
        }

        /** Share any file (GPX, JSON backup, PNG card) through the Android share sheet. */
        @JavascriptInterface public void shareFile(String name, String mime, String data, boolean b64) {
            try {
                File dir = new File(getCacheDir(), "exports");
                dir.mkdirs();
                File f = new File(dir, name.replaceAll("[^A-Za-z0-9._-]", "_"));
                FileOutputStream o = new FileOutputStream(f);
                o.write(b64 ? Base64.decode(data, Base64.DEFAULT) : data.getBytes("UTF-8"));
                o.close();
                Uri u = FileProvider.getUriForFile(MainActivity.this, getPackageName() + ".fp", f);
                Intent i = new Intent(Intent.ACTION_SEND).setType(mime)
                        .putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                runOnUiThread(() -> startActivity(Intent.createChooser(i, "Share")));
            } catch (Exception ignored) {}
        }

        /** Save a PNG into Pictures/MyRun (Android 10+). Returns false if it can't. */
        @JavascriptInterface public boolean saveImage(String name, String b64) {
            if (Build.VERSION.SDK_INT < 29) return false;
            try {
                ContentValues v = new ContentValues();
                v.put(MediaStore.Images.Media.DISPLAY_NAME, name.replaceAll("[^A-Za-z0-9._ -]", "_"));
                v.put(MediaStore.Images.Media.MIME_TYPE, "image/png");
                v.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/MyRun");
                Uri u = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
                if (u == null) return false;
                OutputStream o = getContentResolver().openOutputStream(u);
                o.write(Base64.decode(b64, Base64.DEFAULT));
                o.close();
                return true;
            } catch (Exception e) {
                return false;
            }
        }

        /** Native HTTP GET (road-snapping and place search). Only these two servers are allowed. */
        @JavascriptInterface public void http(final int id, final String url) {
            new Thread(() -> {
                String out = null;
                if (url != null && (url.startsWith("https://routing.openstreetmap.de/")
                        || url.startsWith("https://nominatim.openstreetmap.org/"))) {
                    try {
                        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
                        c.setConnectTimeout(8000);
                        c.setReadTimeout(12000);
                        c.setRequestProperty("User-Agent", "MyRun/3.0 (Android; personal fitness app)");
                        if (c.getResponseCode() == 200) {
                            BufferedReader r = new BufferedReader(new InputStreamReader(c.getInputStream(), "UTF-8"));
                            StringBuilder sb = new StringBuilder();
                            String ln;
                            while ((ln = r.readLine()) != null) sb.append(ln);
                            r.close();
                            out = sb.toString();
                        }
                        c.disconnect();
                    } catch (Exception ignored) {}
                }
                final String js = "window.__net(" + id + "," + (out == null ? "null" : JSONObject.quote(out)) + ")";
                runOnUiThread(() -> web.evaluateJavascript(js, null));
            }).start();
        }
    }
}
