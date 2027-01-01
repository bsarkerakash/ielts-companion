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
        if (act == 9) { countdown(c); return; }
        p.edit().remove("run").apply();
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

    private void countdown(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        int[] ids = m.getAppWidgetIds(new ComponentName(c, getClass()));
        SharedPreferences p = c.getSharedPreferences("home_widget", 0);
        long start = android.os.SystemClock.elapsedRealtime();
        p.edit().putLong("run", start).apply();
        final int count = p.getInt("frames", 0);
        if (count > 1) {
            final PendingResult pending = goAsync();
            final android.os.Handler h = new android.os.Handler(android.os.Looper.getMainLooper());
            h.post(new Runnable() {
                public void run() {
                    if (p.getLong("run", 0) != start) { pending.finish(); return; }
                    int i = (int) ((android.os.SystemClock.elapsedRealtime() - start) / 200);
                    RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_twist);
                    v.setImageViewBitmap(R.id.face, frame(c, Math.min(i, count - 1)));
                    for (int id : ids) m.partiallyUpdateAppWidget(id, v);
                    if (i < count - 1) h.postDelayed(this, 200);
                    else h.postDelayed(() -> { if (p.getLong("run", 0) == start) onUpdate(c, m, ids); pending.finish(); }, 2000);
                }
            });
            return;
        }
        for (int id : ids) {
            RemoteViews v = build(c, id);
            v.setViewVisibility(R.id.hand, View.VISIBLE);
            v.setChronometer(R.id.chrono, start + 30000, null, true);
            m.updateAppWidget(id, v);
        }
        PendingResult done = goAsync();
        new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(() -> {
            if (p.getLong("run", 0) == start) onUpdate(c, m, ids);
            done.finish();
        }, 30000);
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
        RemoteViews v = new RemoteViews(c.getPackageName(), tools ? R.layout.widget_tools
            : kind().equals("word") ? (sq ? R.layout.widget_word_sq : R.layout.widget_word)
            : kind().equals("twist") ? (sq ? R.layout.widget_twist_sq : R.layout.widget_twist) : R.layout.widget_learn);
        if (tools) {
            String[] keys = {"up", "ph", "co", "un"};
            String[] names = {"Band Upgrades", "Phrases & Idioms", "Compound Words", "Uncountable & Zero-Plural"};
            String[] routes = {"vocabulary:upgrades", "vocabulary:phrases", "vocabulary-compounds:compounds", "vocabulary:uncountable"};
            int[] ids = {R.id.b0, R.id.b1, R.id.b2, R.id.b3};
            for (int k = 0; k < 4; k++) {
                android.text.SpannableString t = new android.text.SpannableString(names[k] + " \u203a\n" + pick(d, keys[k], n));
                int end = names[k].length() + 2;
                t.setSpan(new android.text.style.StyleSpan(android.graphics.Typeface.BOLD), 0, end, 0);
                t.setSpan(new android.text.style.ForegroundColorSpan(c.getColor(R.color.wp_ink)), 0, end, 0);
                v.setTextViewText(ids[k], t);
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
            v.setChronometer(R.id.chrono, android.os.SystemClock.elapsedRealtime() + 30000, null, false);
            v.setChronometerCountDown(R.id.chrono, true);
            v.setOnClickPendingIntent(R.id.clock, act(c, 9));
            if (p.getInt("frames", 0) > 1) {
                v.setImageViewBitmap(R.id.face, frame(c, 0));
                v.setViewVisibility(R.id.chrono, View.GONE);
            }
        } else if (kind().equals("learn")) {
            String lesson = d.optString("lesson");
            text(v, "CONTINUE LEARNING", lesson.isEmpty() ? "IELTS Masterclass" : lesson, "Grammar: " + pick(d, "grammar", n));
            button(v, R.id.b0, "Masterclass", open(c, "masterclass"));
            button(v, R.id.b1, "Grammar", open(c, "grammar"));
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
