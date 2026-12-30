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
            m.updateAppWidget(new ComponentName(c, w.getClass()), w.build(c));
    }

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        m.updateAppWidget(ids, build(c));
    }

    @Override
    public void onReceive(Context c, Intent i) {
        if (!"widget.ACT".equals(i.getAction())) { super.onReceive(c, i); return; }
        SharedPreferences p = c.getSharedPreferences("home_widget", 0);
        int act = i.getIntExtra("act", -1);
        if (act < 0) p.edit().putInt("n_" + kind(), p.getInt("n_" + kind(), 0) + 1).remove("pick").apply();
        else p.edit().putInt("pick", act).apply();
        AppWidgetManager.getInstance(c).updateAppWidget(new ComponentName(c, getClass()), build(c));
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

    RemoteViews build(Context c) {
        SharedPreferences p = c.getSharedPreferences("home_widget", 0);
        JSONObject d;
        try { d = new JSONObject(p.getString("data", "{}")); } catch (JSONException e) { d = new JSONObject(); }
        int n = (int) (System.currentTimeMillis() / 86400000L) + p.getInt("n_" + kind(), 0);
        boolean tools = kind().equals("tools");
        RemoteViews v = new RemoteViews(c.getPackageName(), tools ? R.layout.widget_tools : R.layout.widget_card);
        if (tools) {
            String[] keys = {"up", "ph", "co", "un"};
            String[] names = {"Band Upgrades", "Phrases & Idioms", "Compound Words", "Uncountable & Zero-Plural"};
            String[] routes = {"vocabulary", "vocabulary", "vocabulary-compounds", "vocabulary"};
            int[] ids = {R.id.b0, R.id.b1, R.id.b2, R.id.b3};
            for (int k = 0; k < 4; k++) {
                v.setTextViewText(ids[k], names[k] + "\n" + pick(d, keys[k], n));
                v.setOnClickPendingIntent(ids[k], open(c, routes[k]));
            }
            v.setOnClickPendingIntent(R.id.next, act(c, -1));
            return v;
        }
        v.setInt(R.id.root, "setBackgroundResource", kind().equals("word") ? R.drawable.widget_bg_word : kind().equals("learn") ? R.drawable.widget_bg_learn : R.drawable.widget_bg_twist);
        int[] ids = {R.id.b0, R.id.b1, R.id.b2};
        for (int id : ids) v.setViewVisibility(id, View.GONE);
        if (kind().equals("twist")) {
            text(v, "TONGUE TWISTER", pick(d, "twisters", n), "");
            button(v, R.id.b0, "Listen in app", open(c, "pronunciation"));
            button(v, R.id.b1, "Shuffle", act(c, -1));
        } else if (kind().equals("learn")) {
            String lesson = d.optString("lesson");
            text(v, "CONTINUE LEARNING", lesson.isEmpty() ? "IELTS Masterclass" : lesson, "Grammar: " + pick(d, "grammar", n));
            button(v, R.id.b0, "Masterclass", open(c, "masterclass"));
            button(v, R.id.b1, "Grammar Academy", open(c, "grammar"));
        } else {
            JSONArray words = d.optJSONArray("words");
            if (words == null || words.length() < 3) { text(v, "DAILY WORD", "Open the app to sync", ""); v.setOnClickPendingIntent(R.id.root, open(c, "vocabulary")); return v; }
            int len = words.length(), at = n % len, right = n % 3, chosen = p.getInt("pick", -1);
            JSONObject word = words.optJSONObject(at);
            String note = word.optString("m") + "\nClosest in meaning?";
            if (chosen >= 0) note = (chosen == right ? "Correct! " : "Not quite: " + word.optString("syn") + ". ") + word.optString("m");
            text(v, "DAILY WORD \u00b7 " + word.optString("pos"), word.optString("w"), note);
            for (int k = 0; k < 3; k++) {
                int other = (at + (k - right + 3) % 3 * 7) % len;
                button(v, ids[k], words.optJSONObject(other).optString("syn"), act(c, k));
            }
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
