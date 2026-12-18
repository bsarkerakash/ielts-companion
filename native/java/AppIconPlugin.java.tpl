package __PACKAGE__;

import android.content.ComponentName;
import android.content.Context;
import android.content.pm.PackageManager;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Switches the home-screen icon between the seven launcher aliases declared in AndroidManifest.xml (exactly one is enabled):
 *   .IconVioletAlias        Classic, Blue-Violet (default)     .IconBubbleAlias        Bubble, Original (multi-colour)
 *   .IconMintAlias          Classic, Mint Green                .IconBubbleMintAlias    Bubble, Mint Green
 *   .IconMinVioletAlias     Minimal, Blue-Violet               .IconBubbleVioletAlias  Bubble, Blue-Violet
 *   .IconMinMintAlias       Minimal, Mint Green
 * JS: Capacitor.Plugins.AppIcon.setIcon({style:'classic'|'minimal'|'bubble', theme:'violet'|'mint'|'original'}).
 * style defaults to classic; theme 'original' only exists for the bubble style.
 */
@CapacitorPlugin(name = "AppIcon")
public class AppIconPlugin extends Plugin {
    private static final String NAMESPACE = "__PACKAGE__";
    // alias, style, theme
    private static final String[][] ALIASES = {
        { "IconVioletAlias", "classic", "violet" }, { "IconMintAlias", "classic", "mint" },
        { "IconMinVioletAlias", "minimal", "violet" }, { "IconMinMintAlias", "minimal", "mint" },
        { "IconBubbleAlias", "bubble", "original" }, { "IconBubbleMintAlias", "bubble", "mint" }, { "IconBubbleVioletAlias", "bubble", "violet" },
    };

    private ComponentName alias(String name) {
        Context ctx = getContext();
        return new ComponentName(ctx.getPackageName(), NAMESPACE + "." + name);
    }

    private static String aliasFor(String theme, String style) {
        for (String[] a : ALIASES) if (a[1].equals(style) && a[2].equals(theme)) return a[0];
        return null;
    }

    @PluginMethod
    public void setIcon(PluginCall call) {
        String theme = call.getString("theme");
        String style = call.getString("style", "classic");
        String target = theme == null ? null : aliasFor(theme, style);
        if (target == null) {
            call.reject("Unknown icon");
            return;
        }
        try {
            PackageManager pm = getContext().getPackageManager();
            // Enable the new alias first so the app always has a launcher entry, then disable the others.
            pm.setComponentEnabledSetting(alias(target), PackageManager.COMPONENT_ENABLED_STATE_ENABLED, PackageManager.DONT_KILL_APP);
            for (String[] a : ALIASES) {
                if (!a[0].equals(target))
                    pm.setComponentEnabledSetting(alias(a[0]), PackageManager.COMPONENT_ENABLED_STATE_DISABLED, PackageManager.DONT_KILL_APP);
            }
            JSObject ret = new JSObject();
            ret.put("theme", theme);
            ret.put("style", style);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Could not change the app icon");
        }
    }

    @PluginMethod
    public void getIcon(PluginCall call) {
        try {
            PackageManager pm = getContext().getPackageManager();
            String theme = "violet", style = "classic";
            // The manifest default is IconVioletAlias enabled, the rest disabled; an explicit ENABLED state on another alias means it was picked.
            for (String[] a : ALIASES) {
                if (!"IconVioletAlias".equals(a[0]) && pm.getComponentEnabledSetting(alias(a[0])) == PackageManager.COMPONENT_ENABLED_STATE_ENABLED) {
                    style = a[1];
                    theme = a[2];
                }
            }
            JSObject ret = new JSObject();
            ret.put("theme", theme);
            ret.put("style", style);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Could not read the app icon");
        }
    }
}
