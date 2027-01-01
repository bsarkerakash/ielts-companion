package __PACKAGE__;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.*;
import android.net.Uri;
import android.view.View;
import android.widget.RemoteViews;
import org.json.*;

public abstract class CardWidget extends AppWidgetProvider {
    public static class Word extends CardWidget { String kind() { return "word"; } }
    public static class Lessons extends CardWidget { String kind() { return "learn"; } }
    public static class Twister extends CardWidget { String kind() { return "twist"; } }
    public static class Tools extends CardWidget { String kind() { return "tools"; } }

    abstract String kind();

    static void refreshAll(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        for (CardWidget w : new CardWidget[]{new Word(), new Lessons(), new Twister(), new Tools()})
            for (int id : m.getAppWidgetIds(new ComponentName(c, w.getClass()))) m.updateAppWidget(id, w.build(c, id));
    }

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        for (int id : ids) m.updateAppWidget(id, build(c, id));
    }

    @Override
    public void onReceive(Context c, Intent i) {
        if (!"widget.ACT".equals(i.getAction())) { super.onReceive(c, i); return; }
        SharedPreferences p = c.getSharedPreferences("home_widget", 0);
        int act = i.getIntExtra("act", -1);
        if (act == 9) { toggle(c); return; }
        if (kind().equals("twist")) p.edit().remove("run").remove("used").apply();
        if (act == 10) { AppWidgetManager w = AppWidgetManager.getInstance(c); onUpdate(c, w, w.getAppWidgetIds(new ComponentName(c, getClass()))); return; }
        if (act < 0) p.edit().putInt("n_" + kind(), p.getInt("n_" + kind(), 0) + 1).remove("pick").apply();
        else p.edit().putInt("pick", act).apply();
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        onUpdate(c, m, m.getAppWidgetIds(new ComponentName(c, getClass())));
    }

    @Override
    public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, android.os.Bundle o) {
        m.updateAppWidget(id, build(c, id));
    }

    private static android.graphics.Bitmap frame(Context c, int i) {
        return android.graphics.BitmapFactory.decodeFile(new java.io.File(c.getFilesDir(), "watch/" + i + ".png").getPath());
    }

    private static long total(SharedPreferences p) { return p.getInt("secs", 30) * 1000L; }

    private static long elapsed(SharedPreferences p) {
        long run = p.getLong("run", 0), now = android.os.SystemClock.elapsedRealtime();
        long t = p.getLong("used", 0) + (run > 0 && now >= run ? now - run : 0);
        return t >= total(p) ? 0 : t; // finished: back to the start
    }

    private void clock(Context c, RemoteViews v) {
        SharedPreferences p = c.getSharedPreferences("home_widget", 0);
        long used = elapsed(p);
        boolean running = p.getLong("run", 0) > 0 && used > 0, frames = p.getInt("frames", 0) > 1;
        // Every state is set each time: the home screen keeps old values otherwise.
        v.setViewVisibility(R.id.chrono, frames ? View.GONE : View.VISIBLE);
        if (frames) v.setImageViewBitmap(R.id.face, frame(c, (int) Math.min(used / 200, p.getInt("frames", 0) - 1)));
        else v.setImageViewResource(R.id.face, R.drawable.wp_dial);
        v.setChronometer(R.id.chrono, android.os.SystemClock.elapsedRealtime() + total(p) - used + (used > 0 ? 0 : 500), null, running);
        v.setChronometerCountDown(R.id.chrono, true);
        v.setImageViewResource(R.id.play, running ? R.drawable.wp_pause : R.drawable.wp_play);
        v.setOnClickPendingIntent(R.id.play, act(c, 9));
        v.setOnClickPendingIntent(R.id.clock, act(c, 9));
        v.setOnClickPendingIntent(R.id.reset, act(c, 10));
    }

    private static android.graphics.Bitmap frame(Context c, int i) {
        return android.graphics.BitmapFactory.decodeFile(new java.io.File(c.getFilesDir(), "watch/" + i + ".png").getPath());
    }

    private void toggle(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        SharedPreferences p = c.getSharedPreferences("home_widget", 0);
        long used = elapsed(p), now = android.os.SystemClock.elapsedRealtime();
        boolean pause = p.getLong("run", 0) > 0 && used > 0;
        p.edit().putLong("used", used).putLong("run", pause ? 0 : now).apply();
        int[] ids = m.getAppWidgetIds(new ComponentName(c, getClass()));
        onUpdate(c, m, ids);
        if (pause) return;
        final PendingResult pending = goAsync();
        final android.os.Handler h = new android.os.Handler(android.os.Looper.getMainLooper());
        h.post(new Runnable() {
            public void run() {
                if (p.getLong("run", 0) != now) { pending.finish(); return; }
                long t = used + android.os.SystemClock.elapsedRealtime() - now;
                int count = p.getInt("frames", 0);
                if (count > 1) {
                    RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_twist);
                    v.setImageViewBitmap(R.id.face, frame(c, (int) Math.min(t / 200, count - 1)));
                    for (int id : ids) m.partiallyUpdateAppWidget(id, v);
                }
                if (t < total(p)) h.postDelayed(this, 200);
                else h.postDelayed(() -> {
                    if (p.getLong("run", 0) == now) { p.edit().remove("run").remove("used").apply(); onUpdate(c, m, ids); }
                    pending.finish();
                }, 1500);
            }
        });
    }

    private PendingIntent open(Context c, String route) {
        Intent i = c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
        i.putExtra("route", route).setData(Uri.parse("widget://open/" + route));
        i.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(c, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private PendingIntent act(Context c, int a) {
        Intent i = new Intent(c, getClass()).setAction("widget.ACT").putExtra("act", a).setData(Uri.parse("widget://" + kind() + "/" + a));
        return PendingIntent.getBroadcast(c, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static String pick(JSONObject d, String key, int n) {
        JSONArray a = d.optJSONArray(key);
        return a == null || a.length() == 0 ? "Open the app to sync" : a.optString(n % a.length());
    }

    RemoteViews build(Context c, int widgetId) {
        android.os.Bundle o = AppWidgetManager.getInstance(c).getAppWidgetOptions(widgetId);
        int wide = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH), high = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT);
        boolean sq = wide > 0 && wide < high * 1.35f;
        SharedPreferences p = c.getSharedPreferences("home_widget", 0);
        JSONObject d;
        try { d = new JSONObject(p.getString("data", "{}")); } catch (JSONException e) { d = new JSONObject(); }
        int n = (int) (System.currentTimeMillis() / 86400000L) + p.getInt("n_" + kind(), 0);
        boolean tools = kind().equals("tools");
        RemoteViews v = new RemoteViews(c.getPackageName(), tools ? (high >= 200 || (wide > 0 && wide < 300) ? R.layout.widget_tools_tall : R.layout.widget_tools)
            : kind().equals("word") ? (sq ? R.layout.widget_word_sq : R.layout.widget_word)
            : kind().equals("twist") ? (sq ? R.layout.widget_twist_sq : R.layout.widget_twist) : R.layout.widget_learn);
        if (tools) {
            String[] keys = {"up", "ph", "co", "un"};
            String[] names = {"Band Upgrades", "Phrases & Idioms", "Compound Words", "Uncountable & Zero-Plural"};
            String[] routes = {"vocabulary:upgrades", "vocabulary:phrases", "vocabulary-compounds:compounds", "vocabulary:uncountable"};
            int[] ids = {R.id.b0, R.id.b1, R.id.b2, R.id.b3};
            for (int k = 0; k < 4; k++) {
                boolean tall = high >= 200 || (wide > 0 && wide < 300);
                int[] heads = {R.id.t0, R.id.t1, R.id.t2, R.id.t3}, egs = {R.id.e0, R.id.e1, R.id.e2, R.id.e3};
                String[] two = {"Band\nUpgrades", "Phrases &\nIdioms", "Compound\nWords", "Uncountable &\nZero-Plural"};
                String[] tips = {"", "", "\nBuild better vocabulary", "\nCount what you can\u2019t count"};
                v.setTextViewText(heads[k], tall ? two[k] : k == 3 ? "Uncountable &\nZero-Plural" : names[k]);
                v.setTextViewText(egs[k], pick(d, keys[k], n) + tips[k]);
                v.setOnClickPendingIntent(ids[k], open(c, routes[k]));
            }
            v.setOnClickPendingIntent(R.id.next, act(c, -1));
            v.setOnClickPendingIntent(R.id.more, open(c, "vocabulary:words"));
            return v;
        }
        
        int[] ids = {R.id.b0, R.id.b1, R.id.b2};
        for (int id : ids) v.setViewVisibility(id, View.GONE);
        if (kind().equals("twist")) {
            text(v, "TONGUE TWISTER", pick(d, "twisters", n), "");
            button(v, R.id.b0, sq ? "Listen" : "Listen in app", open(c, "pronunciation"));
            button(v, R.id.b1, "Shuffle", act(c, -1));
            clock(c, v);
        } else if (kind().equals("learn")) {
            String lesson = d.optString("lesson");
            text(v, "CONTINUE LEARNING", lesson.isEmpty() ? "IELTS Masterclass" : lesson, "Grammar: " + pick(d, "grammar", n));
            button(v, R.id.b0, "Masterclass", open(c, "masterclass"));
            button(v, R.id.b1, "Grammar", open(c, "grammar"));
            v.setViewVisibility(R.id.head, high > 0 && high < 150 ? View.GONE : View.VISIBLE);
            v.setViewVisibility(R.id.art, wide > 0 && wide < 300 ? View.GONE : View.VISIBLE);
            v.setViewVisibility(R.id.note, high > 0 && high < 150 ? View.GONE : View.VISIBLE);
        } else {
            v.setOnClickPendingIntent(R.id.more, open(c, "vocabulary:words"));
            JSONArray words = d.optJSONArray("words");
            if (words == null || words.length() < 3) { text(v, "DAILY WORD", "Open the app to sync", ""); v.setOnClickPendingIntent(R.id.root, open(c, "vocabulary")); return v; }
            int len = words.length(), at = n % len, right = n % 3, chosen = p.getInt("pick", -1);
            JSONObject word = words.optJSONObject(at);
            String note = word.optString("m") + "\nClosest in meaning?";
            if (chosen >= 0) note = (chosen == right ? "Correct! " : "Not quite: " + word.optString("syn") + ". ") + word.optString("m");
            v.setTextViewText(R.id.ask, chosen < 0 ? "Closest in meaning?" : chosen == right ? "Correct!" : "Not quite: " + word.optString("syn"));
            if (!sq) note = word.optString("m");
            v.setTextViewText(R.id.ask, chosen < 0 ? "Closest in meaning?" : chosen == right ? "Correct!" : "Not quite: " + word.optString("syn"));
            if (!sq) note = word.optString("m");
            text(v, sq ? "DAILY WORD" : "DAILY WORD \u00b7 " + word.optString("pos"), word.optString("w"), note);
            for (int k = 0; k < 3; k++) {
                int other = (at + (k - right + 3) % 3 * 7) % len;
                button(v, ids[k], words.optJSONObject(other).optString("syn"), act(c, k));
            }
            if (chosen >= 0 && chosen < 3) v.setInt(ids[chosen], "setBackgroundResource", chosen == right ? R.drawable.wp_ok : R.drawable.wp_no);
            v.setOnClickPendingIntent(R.id.title, act(c, -1));
        }
        return v;
    }

    private static void text(RemoteViews v, String kicker, String title, String note) {
        v.setTextViewText(R.id.kicker, kicker);
        v.setTextViewText(R.id.title, title);
        v.setTextViewText(R.id.note, note);
    }

    private static void button(RemoteViews v, int id, String label, PendingIntent tap) {
        v.setViewVisibility(id, View.VISIBLE);
        v.setTextViewText(id, label);
        v.setOnClickPendingIntent(id, tap);
    }
}
