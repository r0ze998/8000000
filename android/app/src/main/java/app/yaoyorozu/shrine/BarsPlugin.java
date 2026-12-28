package app.yaoyorozu.shrine;

import android.content.res.Configuration;
import android.graphics.Color;
import android.view.View;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** 画面側の src/utils/native.ts から呼ばれる。古い WebView では、上下の帯に窓の地の色が見える */
@CapacitorPlugin(name = "ShrineBars")
public class BarsPlugin extends Plugin {

    private Integer color;

    @PluginMethod
    public void setColor(PluginCall call) {
        int next;
        try {
            next = Color.parseColor(call.getString("color", ""));
        } catch (IllegalArgumentException | StringIndexOutOfBoundsException error) {
            call.reject("Invalid color", error);
            return;
        }
        getBridge().executeOnMainThread(() -> {
            color = next;
            view().setBackgroundColor(next);
            call.resolve();
        });
    }

    /** 向きや明暗が変わると、Capacitor の SystemBars が次の順番で元の色に塗り直す。そのあとに塗る */
    @Override
    protected void handleOnConfigurationChanged(Configuration newConfig) {
        super.handleOnConfigurationChanged(newConfig);
        if (color == null) return;
        view().post(() -> view().post(() -> view().setBackgroundColor(color)));
    }

    private View view() {
        return getActivity().getWindow().getDecorView();
    }
}
