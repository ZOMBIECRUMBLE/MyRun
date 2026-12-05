package com.myrun.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.media.AudioAttributes;
import android.os.Build;
import android.os.Bundle;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.speech.tts.TextToSpeech;

import androidx.core.app.NotificationCompat;

import com.google.android.gms.common.ConnectionResult;
import com.google.android.gms.common.GoogleApiAvailability;
import com.google.android.gms.location.FusedLocationProviderClient;
import com.google.android.gms.location.LocationCallback;
import com.google.android.gms.location.LocationRequest;
import com.google.android.gms.location.LocationResult;
import com.google.android.gms.location.LocationServices;
import com.google.android.gms.location.Priority;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Locale;

/**
 * Foreground service: keeps recording GPS fixes (fused location when available, plain GPS otherwise),
 * counts steps, speaks split cues and turn-by-turn directions, all with the screen off.
 */
public class TrackerService extends Service implements LocationListener, SensorEventListener {
    static final Object L = new Object();
    static boolean rec, run, gap, gpsOn = true, cues, miles;
    static long t0, start;
    static double acc, dist, lastSplitEl;
    static int marks;
    static String type = "Walk";
    static Location lastLoc;
    static final ArrayList<double[]> fx = new ArrayList<>();

    // steps
    static long stepBase = -1, stepRaw = 0, stepPaused = 0, stepPauseAt = -1;
    static boolean stepSensor = false;

    // navigation (route following)
    static double[][] navPts;
    static double[] navCum;
    static int[] navTurns;
    static String[] navTxt;
    static boolean navVoice, arrived;
    static boolean[] s250, s50;
    static int ri, nextT;
    static long lastOffSay;

    LocationManager lm;
    FusedLocationProviderClient fused;
    LocationCallback fusedCb;
    SensorManager sm;
    PowerManager.WakeLock wl;
    TextToSpeech tts;
    boolean ttsOk;
    long lastNote;

    @Override public IBinder onBind(Intent i) { return null; }

    @Override
    public int onStartCommand(Intent in, int flags, int id) {
        if (in == null) { stopSelf(); return START_NOT_STICKY; }
        String a = in.getAction();

        if ("STOP".equals(a)) {
            stopUpdates();
            stopSteps();
            synchronized (L) { rec = false; run = false; }
            if (wl != null && wl.isHeld()) wl.release();
            stopForeground(true);
            stopSelf();
            return START_NOT_STICKY;
        }
        if (a != null && !rec) { stopSelf(); return START_NOT_STICKY; }
        if ("PAUSE".equals(a)) { stopUpdates(); post("Paused"); return START_NOT_STICKY; }
        if ("RESUME".equals(a)) { startUpdates(); post("Recording"); return START_NOT_STICKY; }

        synchronized (L) {
            if (!rec) {
                rec = true; run = true; gap = false; acc = 0;
                start = t0 = System.currentTimeMillis();
                fx.clear();
                dist = 0; marks = 0; lastSplitEl = 0; lastLoc = null;
                stepBase = -1; stepRaw = 0; stepPaused = 0; stepPauseAt = -1;
                ri = 0; nextT = 0; arrived = false; lastOffSay = 0;
                if (navTurns != null) { s250 = new boolean[navTurns.length]; s50 = new boolean[navTurns.length]; }
                String t = in.getStringExtra("type");
                type = t == null ? "Walk" : t;
                cues = in.getBooleanExtra("cues", false);
                miles = in.getBooleanExtra("miles", false);
            }
        }
        Notification n = note("Recording your " + type.toLowerCase());
        if (Build.VERSION.SDK_INT >= 29) startForeground(1, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION);
        else startForeground(1, n);

        if ((cues || (navPts != null && navVoice)) && tts == null) {
            tts = new TextToSpeech(getApplicationContext(), status -> {
                if (status == TextToSpeech.SUCCESS) {
                    ttsOk = true;
                    try {
                        tts.setLanguage(Locale.getDefault());
                        tts.setAudioAttributes(new AudioAttributes.Builder()
                                .setUsage(AudioAttributes.USAGE_ASSISTANCE_NAVIGATION_GUIDANCE)
                                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build());
                        if (navPts != null && navVoice) tts.speak("Follow the route", TextToSpeech.QUEUE_ADD, null, "start");
                    } catch (Exception ignored) {}
                }
            });
        }

        PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
        if (wl == null) wl = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "myrun:track");
        if (!wl.isHeld()) wl.acquire(12 * 60 * 60 * 1000L);
        startUpdates();
        startSteps();
        return START_NOT_STICKY;
    }

    Notification note(String text) {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel c = new NotificationChannel("trk", "Activity tracking", NotificationManager.IMPORTANCE_LOW);
            getSystemService(NotificationManager.class).createNotificationChannel(c);
        }
        PendingIntent pi = PendingIntent.getActivity(this, 0,
                new Intent(this, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_NEW_TASK),
                PendingIntent.FLAG_IMMUTABLE);
        return new NotificationCompat.Builder(this, "trk")
                .setSmallIcon(R.drawable.ic_stat)
                .setContentTitle("MyRun")
                .setContentText(text)
                .setContentIntent(pi)
                .setOnlyAlertOnce(true)
                .setOngoing(true)
                .build();
    }

    void post(String text) {
        getSystemService(NotificationManager.class).notify(1, note(text));
    }

    /* ---------------- location: fused first, plain GPS as fallback ---------------- */
    boolean useFused() {
        try {
            return GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(this) == ConnectionResult.SUCCESS;
        } catch (Throwable t) {
            return false;
        }
    }

    void startUpdates() {
        stopUpdates();
        try {
            lm = (LocationManager) getSystemService(LOCATION_SERVICE);
            gpsOn = lm.isProviderEnabled(LocationManager.GPS_PROVIDER);
            if (useFused()) {
                fused = LocationServices.getFusedLocationProviderClient(this);
                LocationRequest rq = new LocationRequest.Builder(Priority.PRIORITY_HIGH_ACCURACY, 1000)
                        .setMinUpdateIntervalMillis(500)
                        .setMinUpdateDistanceMeters(0f)
                        .setWaitForAccurateLocation(false)
                        .build();
                fusedCb = new LocationCallback() {
                    @Override public void onLocationResult(LocationResult r) {
                        for (Location l : r.getLocations()) handle(l);
                    }
                };
                fused.requestLocationUpdates(rq, fusedCb, Looper.getMainLooper());
                return;
            }
            lm.requestLocationUpdates(LocationManager.GPS_PROVIDER, 1000, 0, this, Looper.getMainLooper());
        } catch (SecurityException | IllegalArgumentException e) {
            gpsOn = false;
        } catch (Throwable t) {
            try { // fused failed for some reason: fall back to plain GPS
                lm.requestLocationUpdates(LocationManager.GPS_PROVIDER, 1000, 0, this, Looper.getMainLooper());
            } catch (Throwable ignored) { gpsOn = false; }
        }
    }

    void stopUpdates() {
        try { if (fused != null && fusedCb != null) fused.removeLocationUpdates(fusedCb); } catch (Throwable ignored) {}
        fusedCb = null;
        try { if (lm != null) lm.removeUpdates(this); } catch (Exception ignored) {}
    }

    /* ---------------- steps ---------------- */
    void startSteps() {
        try {
            sm = (SensorManager) getSystemService(SENSOR_SERVICE);
            Sensor s = sm.getDefaultSensor(Sensor.TYPE_STEP_COUNTER);
            if (s != null) stepSensor = sm.registerListener(this, s, SensorManager.SENSOR_DELAY_UI);
        } catch (Exception ignored) {}
    }

    void stopSteps() {
        try { if (sm != null) sm.unregisterListener(this); } catch (Exception ignored) {}
    }

    @Override
    public void onSensorChanged(SensorEvent e) {
        synchronized (L) {
            long v = (long) e.values[0];
            stepRaw = v;
            if (stepBase < 0) stepBase = v;
        }
    }
    @Override public void onAccuracyChanged(Sensor s, int a) {}

    @Override
    public void onDestroy() {
        stopUpdates();
        stopSteps();
        if (wl != null && wl.isHeld()) wl.release();
        if (tts != null) { try { tts.shutdown(); } catch (Exception ignored) {} tts = null; }
        super.onDestroy();
    }

    /* ---------------- helpers ---------------- */
    static String clock(double sec) {
        int s = (int) sec, h = s / 3600, m = (s % 3600) / 60, c = s % 60;
        return h > 0 ? String.format(Locale.US, "%d:%02d:%02d", h, m, c) : String.format(Locale.US, "%d:%02d", m, c);
    }

    static String spoken(double sec) {
        int s = (int) sec, h = s / 3600, m = (s % 3600) / 60, c = s % 60;
        StringBuilder b = new StringBuilder();
        if (h > 0) b.append(h).append(h == 1 ? " hour " : " hours ");
        if (m > 0) b.append(m).append(m == 1 ? " minute " : " minutes ");
        b.append(c).append(c == 1 ? " second" : " seconds");
        return b.toString();
    }

    static double hav(double la1, double lo1, double la2, double lo2) {
        double r = Math.PI / 180, dl = (la2 - la1) * r, dn = (lo2 - lo1) * r;
        double q = Math.sin(dl / 2) * Math.sin(dl / 2) + Math.cos(la1 * r) * Math.cos(la2 * r) * Math.sin(dn / 2) * Math.sin(dn / 2);
        return 2 * 6371000 * Math.asin(Math.sqrt(q));
    }

    static String fmtDist(double m) {
        if (miles) {
            double ft = m * 3.281;
            if (ft < 1000) return (Math.max(50, Math.round(ft / 50.0) * 50)) + " feet";
            return String.format(Locale.US, "%.1f miles", m / 1609.344);
        }
        if (m < 1000) return (Math.max(10, Math.round(m / 10.0) * 10)) + " meters";
        return String.format(Locale.US, "%.1f kilometers", m / 1000.0);
    }

    void speak(String text) {
        if (tts != null && ttsOk) {
            try { tts.speak(text, TextToSpeech.QUEUE_ADD, null, "c" + System.nanoTime()); } catch (Exception ignored) {}
        }
    }

    /* ---------------- turn-by-turn ---------------- */
    void navUpdate(Location l) {
        if (navPts == null || !navVoice || navTurns == null) return;
        double la = l.getLatitude(), lo = l.getLongitude();
        int n = navPts.length, bi = ri;
        double bd = 1e12;
        int a = Math.max(0, ri - 10), b = Math.min(n - 1, ri + 150);
        for (int i = a; i <= b; i++) {
            double d = hav(la, lo, navPts[i][0], navPts[i][1]);
            if (d < bd) { bd = d; bi = i; }
        }
        if (bd > 60) {
            double gd = 1e12;
            int gi = 0;
            for (int i = 0; i < n; i++) {
                double d = hav(la, lo, navPts[i][0], navPts[i][1]);
                if (d < gd) { gd = d; gi = i; }
            }
            if (gd > 60) {
                long now = System.currentTimeMillis();
                if (now - lastOffSay > 30000) { lastOffSay = now; speak("You are off route"); }
                return;
            }
            bi = gi;
        }
        ri = bi;
        int before = nextT;
        while (nextT < navTurns.length && navTurns[nextT] <= ri) nextT++;
        if (nextT < navTurns.length) {
            double rem = navCum[navTurns[nextT]] - navCum[ri];
            if (nextT != before && rem > 600) { speak("Continue straight for " + fmtDist(rem)); s250[nextT] = false; }
            if (rem <= 45 && !s50[nextT]) {
                s50[nextT] = true; s250[nextT] = true;
                speak(navTxt[nextT]);
            } else if (rem <= 250 && !s250[nextT]) {
                s250[nextT] = true;
                speak("In " + fmtDist(rem) + ", " + navTxt[nextT].toLowerCase(Locale.US));
            }
        } else if (!arrived && navCum[n - 1] - navCum[ri] <= 25) {
            arrived = true;
            speak("You have arrived at your destination");
        }
    }

    /* ---------------- fix handling ---------------- */
    void handle(Location l) {
        synchronized (L) {
            if (!run) return;
            double el = acc + (System.currentTimeMillis() - t0) / 1000.0;
            fx.add(new double[]{l.getLatitude(), l.getLongitude(),
                    l.hasAltitude() ? l.getAltitude() : Double.NaN,
                    l.getAccuracy(), l.getTime(), el, gap ? 1 : 0});
            gap = false;
            navUpdate(l);

            double unit = miles ? 1609.344 : 1000;
            if (l.getAccuracy() <= 40) {
                if (lastLoc == null) {
                    lastLoc = l;
                } else {
                    float d = lastLoc.distanceTo(l);
                    double dt = (l.getTime() - lastLoc.getTime()) / 1000.0;
                    if (d >= 3 && (dt <= 0 || d / dt <= 25)) {
                        dist += d;
                        lastLoc = l;
                        if (cues && dist >= (marks + 1) * unit) {
                            marks++;
                            String u = miles ? "mile" : "kilometer";
                            speak(u + " " + marks + ". Time " + spoken(el) + ". Pace " + spoken(el - lastSplitEl) + " per " + u + ".");
                            lastSplitEl = el;
                        }
                    }
                }
            }
            long now = System.currentTimeMillis();
            if (now - lastNote > 5000) {
                lastNote = now;
                post(String.format(Locale.US, "%.2f %s \u00b7 %s", dist / unit, miles ? "mi" : "km", clock(el)));
            }
        }
    }

    @Override public void onLocationChanged(Location l) { handle(l); }
    @Override public void onProviderEnabled(String p) { gpsOn = true; }
    @Override public void onProviderDisabled(String p) { gpsOn = false; }
    @Override public void onStatusChanged(String p, int s, Bundle b) {}

    /* ---- state shared with the web UI (called from MainActivity's JS bridge) ---- */
    static void pause() {
        synchronized (L) {
            if (rec && run) { acc += (System.currentTimeMillis() - t0) / 1000.0; run = false; stepPauseAt = stepRaw; }
        }
    }
    static void resume() {
        synchronized (L) {
            if (rec && !run) {
                t0 = System.currentTimeMillis(); run = true; gap = true; lastLoc = null;
                if (stepPauseAt >= 0) { stepPaused += stepRaw - stepPauseAt; stepPauseAt = -1; }
            }
        }
    }
    static void reset() { synchronized (L) { rec = false; run = false; } }

    static void setNav(String json) {
        synchronized (L) {
            try {
                if (json == null || json.isEmpty()) { navPts = null; navTurns = null; return; }
                JSONObject o = new JSONObject(json);
                JSONArray p = o.getJSONArray("pts");
                int n = p.length();
                double[][] pts = new double[n][2];
                double[] cum = new double[n];
                for (int i = 0; i < n; i++) {
                    JSONArray q = p.getJSONArray(i);
                    pts[i][0] = q.getDouble(0);
                    pts[i][1] = q.getDouble(1);
                    if (i > 0) cum[i] = cum[i - 1] + hav(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]);
                }
                JSONArray t = o.getJSONArray("turns");
                int m = t.length();
                int[] tk = new int[m];
                String[] tx = new String[m];
                for (int i = 0; i < m; i++) {
                    JSONObject to = t.getJSONObject(i);
                    tk[i] = to.getInt("k");
                    tx[i] = to.getString("t");
                }
                navPts = pts; navCum = cum; navTurns = tk; navTxt = tx;
                s250 = new boolean[m]; s50 = new boolean[m];
                navVoice = o.optInt("v", 1) == 1;
                ri = 0; nextT = 0; arrived = false;
            } catch (Exception e) {
                navPts = null; navTurns = null;
            }
        }
    }

    static String state() {
        synchronized (L) {
            double el = acc + (run ? (System.currentTimeMillis() - t0) / 1000.0 : 0);
            long steps = -1;
            if (stepSensor && stepBase >= 0) {
                long raw = (run || stepPauseAt < 0) ? stepRaw : stepPauseAt;
                steps = Math.max(0, raw - stepBase - stepPaused);
            }
            return "{\"rec\":" + (rec ? 1 : 0) + ",\"run\":" + (run ? 1 : 0) + ",\"el\":" + el
                    + ",\"n\":" + fx.size() + ",\"t0\":" + start + ",\"type\":\"" + type + "\",\"gps\":" + (gpsOn ? 1 : 0)
                    + ",\"steps\":" + steps + "}";
        }
    }

    static String fixes(int from) {
        synchronized (L) {
            StringBuilder b = new StringBuilder("[");
            boolean first = true;
            for (int i = Math.max(0, from); i < fx.size(); i++) {
                double[] d = fx.get(i);
                if (!first) b.append(',');
                first = false;
                b.append('[').append(d[0]).append(',').append(d[1]).append(',')
                 .append(Double.isNaN(d[2]) ? "null" : String.valueOf(d[2])).append(',')
                 .append(d[3]).append(',').append((long) d[4]).append(',').append(d[5]).append(',')
                 .append((int) d[6]).append(']');
            }
            return b.append(']').toString();
        }
    }
}
