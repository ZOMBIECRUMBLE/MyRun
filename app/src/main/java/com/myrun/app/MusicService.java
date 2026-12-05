package com.myrun.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;

import androidx.core.app.NotificationCompat;

/**
 * Keeps the app (and the WebView that plays the songs) alive while music is playing with the screen off,
 * and shows a notification with previous / play-pause / next buttons.
 */
public class MusicService extends Service {
    static MusicService inst;
    static String title = "";
    static boolean playing;

    @Override public IBinder onBind(Intent i) { return null; }

    @Override
    public void onCreate() {
        super.onCreate();
        inst = this;
    }

    @Override
    public int onStartCommand(Intent in, int flags, int id) {
        String a = in == null ? null : in.getAction();
        if ("PREV".equals(a)) MainActivity.js("window.__music&&window.__music('prev')");
        else if ("NEXT".equals(a)) MainActivity.js("window.__music&&window.__music('next')");
        else if ("TOGGLE".equals(a)) MainActivity.js("window.__music&&window.__music('toggle')");
        Notification n = build();
        if (Build.VERSION.SDK_INT >= 29) startForeground(2, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        else startForeground(2, n);
        return START_NOT_STICKY;
    }

    PendingIntent act(String action, int code) {
        return PendingIntent.getService(this, code, new Intent(this, MusicService.class).setAction(action), PendingIntent.FLAG_IMMUTABLE);
    }

    Notification build() {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel c = new NotificationChannel("music", "Music", NotificationManager.IMPORTANCE_LOW);
            getSystemService(NotificationManager.class).createNotificationChannel(c);
        }
        PendingIntent open = PendingIntent.getActivity(this, 0,
                new Intent(this, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_NEW_TASK),
                PendingIntent.FLAG_IMMUTABLE);
        return new NotificationCompat.Builder(this, "music")
                .setSmallIcon(R.drawable.ic_stat)
                .setContentTitle(title.isEmpty() ? "MyRun Music" : title)
                .setContentText(playing ? "Playing" : "Paused")
                .setContentIntent(open)
                .setOnlyAlertOnce(true)
                .setOngoing(playing)
                .addAction(android.R.drawable.ic_media_previous, "Previous", act("PREV", 1))
                .addAction(playing ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play,
                        playing ? "Pause" : "Play", act("TOGGLE", 2))
                .addAction(android.R.drawable.ic_media_next, "Next", act("NEXT", 3))
                .build();
    }

    void refresh() {
        getSystemService(NotificationManager.class).notify(2, build());
    }

    static void update(Context c, String t, boolean p) {
        title = t == null ? "" : t;
        playing = p;
        if (inst != null) {
            inst.refresh();
        } else {
            Intent i = new Intent(c, MusicService.class);
            if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i);
            else c.startService(i);
        }
    }

    static void stop() {
        if (inst != null) {
            inst.stopForeground(true);
            inst.stopSelf();
        }
    }

    @Override
    public void onDestroy() {
        inst = null;
        super.onDestroy();
    }
}
