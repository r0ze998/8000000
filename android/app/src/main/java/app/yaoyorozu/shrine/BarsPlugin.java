package app.yaoyorozu.shrine;

import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** 画面側の src/utils/native.ts から呼ばれる。古い WebView では、上下の帯に窓の地の色が見える */
@CapacitorPlugin(name = "ShrineBars")
public class BarsPlugin extends Plugin {

    @PluginMethod
    public void setColor(PluginCall call) {
        int color;
        try {
            color = Color.parseColor(call.getString("color", ""));
        } catch (IllegalArgumentException | StringIndexOutOfBoundsException error) {
            call.reject("Invalid color", error);
            return;
        }
        getBridge().executeOnMainThread(() -> {
            getActivity().getWindow().setBackgroundDrawable(new ColorDrawable(color));
            call.resolve();
        });
    }
}
