package __PACKAGE__;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(AppIconPlugin.class);
        super.onCreate(savedInstanceState);
    }

    // Tell the page to pause Listening audio when the app is paused.
    @Override
    public void onPause() {
        if (getBridge() != null) getBridge().getWebView().evaluateJavascript("window.dispatchEvent(new Event('ielts:pause'))", null);
        super.onPause();
    }
}
