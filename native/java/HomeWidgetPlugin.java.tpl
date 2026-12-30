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
