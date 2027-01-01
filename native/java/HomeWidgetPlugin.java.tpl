package __PACKAGE__;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "HomeWidget")
public class HomeWidgetPlugin extends Plugin {
    @Override
    protected void handleOnNewIntent(android.content.Intent intent) {
        getActivity().setIntent(intent);
    }

    @PluginMethod
    public void watch(PluginCall call) {
        try {
            com.getcapacitor.JSArray f = call.getArray("frames");
            java.io.File dir = new java.io.File(getContext().getFilesDir(), "watch");
            dir.mkdirs();
            java.io.File[] old = dir.listFiles();
            if (old != null) for (java.io.File x : old) x.delete();
            for (int i = 0; i < f.length(); i++)
                try (java.io.FileOutputStream out = new java.io.FileOutputStream(new java.io.File(dir, i + ".png"))) {
                    out.write(android.util.Base64.decode(f.getString(i), 0));
                }
            getContext().getSharedPreferences("home_widget", 0).edit().putInt("frames", f.length()).putInt("secs", call.getInt("seconds", 30)).remove("run").remove("used").apply();
            CardWidget.refreshAll(getContext());
            call.resolve();
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }

    @PluginMethod
    public void update(PluginCall call) {
        getContext().getSharedPreferences("home_widget", 0).edit().putString("data", call.getData().toString()).apply();
        TodayWidget.refresh(getContext());
        CardWidget.refreshAll(getContext());
        com.getcapacitor.JSObject out = new com.getcapacitor.JSObject();
        android.content.Intent i = getActivity().getIntent();
        out.put("route", i.getStringExtra("route"));
        i.removeExtra("route");
        call.resolve(out);
    }
}
