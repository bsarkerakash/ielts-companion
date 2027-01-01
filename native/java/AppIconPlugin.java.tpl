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
 * Switches the home-screen icon between the launcher aliases declared in AndroidManifest.xml (exactly one is enabled).
 * There are 7 icons (3 styles) x 2 backgrounds (dark, white) x 12 target bands (4.0 to 9.0 in half bands, plus "not set") = 168 aliases:
 *   IconVioletAlias, IconMintAlias, IconMinVioletAlias, IconMinMintAlias, IconBubbleAlias, IconBubbleMintAlias, IconBubbleVioletAlias
 *   (dark) and IconWhiteVioletAlias ... IconWhiteBubbleVioletAlias (white) show target 8.0 (the original aliases); the others add a
 *   score code before "Alias", e.g. IconMinVioletS75Alias, IconWhiteBubbleSXAlias.
 * JS: Capacitor.Plugins.AppIcon.setIcon({style:'classic'|'minimal'|'bubble', theme:'violet'|'mint'|'original', score:'40'..'90'|'x', bg:'dark'|'white'}).
 * style defaults to classic, score to 80 and bg to dark; theme 'original' only exists for the bubble style.
 */
@CapacitorPlugin(name = "AppIcon")
public class AppIconPlugin extends Plugin {
    private static final String NAMESPACE = "__PACKAGE__";
    private static final String DEFAULT_ALIAS = "IconWhiteSymSkillsAlias";
    private static final String DEFAULT_SCORE = "80";
    // score codes: target band x 10 ("40" = 4.0 ... "90" = 9.0) or "x" = not set
    private static final String[] SCORES = { "40", "45", "50", "55", "60", "65", "70", "75", "80", "85", "90", "x" };
    // alias, style, theme, background
    private static final String[][] ALIASES = {
        { "IconSymSkillsAlias", "symbol", "skills", "dark" }, { "IconWhiteSymSkillsAlias", "symbol", "skills", "white" },
        { "IconSymBookAlias", "symbol", "book", "dark" }, { "IconWhiteSymBookAlias", "symbol", "book", "white" },
        { "IconSymTargetAlias", "symbol", "target", "dark" }, { "IconWhiteSymTargetAlias", "symbol", "target", "white" },
        { "IconSymTestAlias", "symbol", "test", "dark" }, { "IconWhiteSymTestAlias", "symbol", "test", "white" },
        { "IconSymTimerAlias", "symbol", "timer", "dark" }, { "IconWhiteSymTimerAlias", "symbol", "timer", "white" },
        { "IconVioletAlias", "classic", "violet", "dark" }, { "IconMintAlias", "classic", "mint", "dark" },
        { "IconMinVioletAlias", "minimal", "violet", "dark" }, { "IconMinMintAlias", "minimal", "mint", "dark" },
        { "IconBubbleAlias", "bubble", "original", "dark" }, { "IconBubbleMintAlias", "bubble", "mint", "dark" }, { "IconBubbleVioletAlias", "bubble", "violet", "dark" },
        { "IconWhiteVioletAlias", "classic", "violet", "white" }, { "IconWhiteMintAlias", "classic", "mint", "white" },
        { "IconWhiteMinVioletAlias", "minimal", "violet", "white" }, { "IconWhiteMinMintAlias", "minimal", "mint", "white" },
        { "IconWhiteBubbleAlias", "bubble", "original", "white" }, { "IconWhiteBubbleMintAlias", "bubble", "mint", "white" }, { "IconWhiteBubbleVioletAlias", "bubble", "violet", "white" },
    };

    private ComponentName component(String name) {
        Context ctx = getContext();
        return new ComponentName(ctx.getPackageName(), NAMESPACE + "." + name);
    }

    /** 8.0 keeps the original alias name; any other score adds "S<code>" before "Alias" (code upper-cased: IconMintS75Alias, IconMintSXAlias). */
    private static String aliasName(String base, String score) {
        if (DEFAULT_SCORE.equals(score) || base.contains("Sym")) return base;
        return base.substring(0, base.length() - "Alias".length()) + "S" + score.toUpperCase() + "Alias";
    }

    private static String baseFor(String theme, String style, String bg) {
        for (String[] a : ALIASES) if (a[1].equals(style) && a[2].equals(theme) && a[3].equals(bg)) return a[0];
        return null;
    }

    private static boolean validScore(String score) {
        for (String s : SCORES) if (s.equals(score)) return true;
        return false;
    }

    /** The manifest default is IconVioletAlias enabled and every other alias disabled; DEFAULT therefore means "on" only for that one. */
    private boolean isOn(PackageManager pm, String name) {
        int state = pm.getComponentEnabledSetting(component(name));
        return state == PackageManager.COMPONENT_ENABLED_STATE_ENABLED
            || (state == PackageManager.COMPONENT_ENABLED_STATE_DEFAULT && DEFAULT_ALIAS.equals(name));
    }

    @PluginMethod
    public void setIcon(PluginCall call) {
        String theme = call.getString("theme");
        String style = call.getString("style", "classic");
        String score = call.getString("score", DEFAULT_SCORE);
        String bg = call.getString("bg", "dark");
        String base = theme == null ? null : baseFor(theme, style, bg);
        if (base == null || !validScore(score)) {
            call.reject("Unknown icon");
            return;
        }
        String target = aliasName(base, score);
        try {
            PackageManager pm = getContext().getPackageManager();
            // Enable the new alias first so the app always has a launcher entry, then disable every other one that is on.
            if (!isOn(pm, target))
                pm.setComponentEnabledSetting(component(target), PackageManager.COMPONENT_ENABLED_STATE_ENABLED, PackageManager.DONT_KILL_APP);
            for (String[] a : ALIASES) {
                for (String sc : SCORES) {
                    String name = aliasName(a[0], sc);
                    if (name.equals(target)) continue;
                    try {
                        if (isOn(pm, name))
                            pm.setComponentEnabledSetting(component(name), PackageManager.COMPONENT_ENABLED_STATE_DISABLED, PackageManager.DONT_KILL_APP);
                    } catch (Exception ignored) { /* alias missing from an older manifest */ }
                }
            }
            JSObject ret = new JSObject();
            ret.put("theme", theme);
            ret.put("style", style);
            ret.put("score", score);
            ret.put("bg", bg);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Could not change the app icon");
        }
    }

    @PluginMethod
    public void getIcon(PluginCall call) {
        try {
            PackageManager pm = getContext().getPackageManager();
            String theme = "violet", style = "classic", score = DEFAULT_SCORE, bg = "dark";
            for (String[] a : ALIASES) {
                for (String sc : SCORES) {
                    try {
                        if (isOn(pm, aliasName(a[0], sc))) { style = a[1]; theme = a[2]; bg = a[3]; score = sc; }
                    } catch (Exception ignored) { }
                }
            }
            JSObject ret = new JSObject();
            ret.put("theme", theme);
            ret.put("style", style);
            ret.put("score", score);
            ret.put("bg", bg);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Could not read the app icon");
        }
    }
}
