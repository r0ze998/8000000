package app.yaoyorozu.shrine;

import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.util.Arrays;
import java.util.Iterator;
import java.util.List;
import org.json.JSONObject;

/** 画面側の src/utils/widget.ts から呼ばれ、ウィジェットに出すものを受け取る */
@CapacitorPlugin(name = "ShrineWidget")
public class WidgetPlugin extends Plugin {

    private static final List<String> SKIES = Arrays.asList("dawn", "day", "dusk", "night");

    @PluginMethod
    public void getArt(PluginCall call) {
        JSObject result = new JSObject();
        JSONObject data = WidgetStore.read(getContext());
        if (data != null) result.put("art", data.optString("art"));
        call.resolve(result);
    }

    @PluginMethod
    public void save(PluginCall call) {
        String data = call.getString("data");
        JSObject files = call.getObject("files", new JSObject());
        if (data == null || files == null) {
            call.reject("Missing data");
            return;
        }
        try {
            // 絵を先に置く。途中で止まっても、次に開いたときに描き直される
            for (Iterator<String> skies = files.keys(); skies.hasNext(); ) {
                String sky = skies.next();
                if (!SKIES.contains(sky)) continue;
                WidgetStore.write(WidgetStore.image(getContext(), sky), Base64.decode(files.optString(sky), Base64.DEFAULT));
            }
            WidgetStore.writeData(getContext(), data);
        } catch (IOException | IllegalArgumentException error) {
            call.reject("Cannot save the widget", error);
            return;
        }
        ShrineWidget.updateAll(getContext());
        call.resolve();
    }

    @PluginMethod
    public void pin(PluginCall call) {
        AppWidgetManager manager = AppWidgetManager.getInstance(getContext());
        boolean isSupported =
            manager.isRequestPinAppWidgetSupported() &&
            manager.requestPinAppWidget(new ComponentName(getContext(), ShrineWidget.class), null, null);
        call.resolve(new JSObject().put("isSupported", isSupported));
    }
}
