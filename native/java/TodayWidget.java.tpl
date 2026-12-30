package __PACKAGE__;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.view.View;
import android.widget.RemoteViews;
import java.text.SimpleDateFormat;
import java.util.*;
import org.json.JSONObject;

public class TodayWidget extends AppWidgetProvider {
    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        m.updateAppWidget(ids, build(c));
    }

    static void refresh(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        m.updateAppWidget(new ComponentName(c, TodayWidget.class), build(c));
    }

    private static String key(Calendar d) {
        return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(d.getTime());
    }

    private static RemoteViews build(Context c) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_today);
        JSONObject data;
        try { data = new JSONObject(c.getSharedPreferences("home_widget", 0).getString("data", "{}")); }
        catch (Exception e) { data = new JSONObject(); }

        Calendar now = Calendar.getInstance();
        now.set(Calendar.HOUR_OF_DAY, 12);
        Set<String> studied = new HashSet<>(Arrays.asList(data.optString("days").split(",")));

        String exam = "Set date";
        try {
            Date date = new SimpleDateFormat("yyyy-MM-dd HH", Locale.US).parse(data.optString("examDate") + " 12");
            long left = Math.round((date.getTime() - now.getTimeInMillis()) / 86400000.0);
            exam = left > 1 ? left + " days" : left == 1 ? "1 day" : left == 0 ? "Today" : "Passed";
        } catch (Exception ignored) { }

        JSONObject minutes = data.optJSONObject("minutes");
        int done = minutes == null ? 0 : minutes.optInt(key(now));
        int goal = Math.max(1, data.optInt("goal", 60));

        Calendar d = (Calendar) now.clone();
        if (!studied.contains(key(d))) d.add(Calendar.DATE, -1);
        int streak = 0;
        while (studied.contains(key(d))) { streak++; d.add(Calendar.DATE, -1); }

        String target = data.optString("target");
        v.setTextViewText(R.id.exam, exam);
        v.setTextViewText(R.id.today, done + " / " + goal + " min");
        v.setProgressBar(R.id.bar, goal, Math.min(done, goal), false);
        v.setTextViewText(R.id.streak, streak + "-day streak");
        v.setTextViewText(R.id.target, target.isEmpty() ? "" : "Target " + target);

        int[] dots = {R.id.d0, R.id.d1, R.id.d2, R.id.d3, R.id.d4, R.id.d5, R.id.d6};
        Calendar day = (Calendar) now.clone();
        day.add(Calendar.DATE, -((day.get(Calendar.DAY_OF_WEEK) + 5) % 7));
        for (int id : dots) {
            v.setImageViewResource(id, studied.contains(key(day)) ? R.drawable.widget_dot_on : R.drawable.widget_dot_off);
            day.add(Calendar.DATE, 1);
        }

        v.setOnClickPendingIntent(R.id.root, PendingIntent.getActivity(c, 0,
            c.getPackageManager().getLaunchIntentForPackage(c.getPackageName()),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        return v;
    }
}
