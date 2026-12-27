package app.yaoyorozu.shrine;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.SizeF;
import android.widget.RemoteViews;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.HashMap;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONObject;

/** ホーム画面に、自分の境内と今日の祈りを出す。出すものは画面側が決め、ここでは時刻に合うものを選ぶ */
public class ShrineWidget extends AppWidgetProvider {

    /** src/utils/widget.ts の WIDGET_URL と同じ */
    private static final Uri PRAY = Uri.parse("yaoyorozu://pray");
    private static final int INK = 0xFF1A2947;
    private static final int PALE = 0xFFFFFFFF;
    /** 横がこの倍より長ければ、言葉を絵の横に置く */
    private static final float WIDE = 1.5f;

    static void updateAll(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        update(context, manager, manager.getAppWidgetIds(new ComponentName(context, ShrineWidget.class)));
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        update(context, manager, ids);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager, int id, Bundle options) {
        update(context, manager, new int[] { id });
    }

    private static void update(Context context, AppWidgetManager manager, int[] ids) {
        if (ids.length == 0) return;
        Scene scene = new Scene(context);
        for (int id : ids) manager.updateAppWidget(id, build(context, scene, manager.getAppWidgetOptions(id)));
    }

    private static RemoteViews build(Context context, Scene scene, Bundle options) {
        RemoteViews tall = fill(context, scene, R.layout.shrine_widget_tall);
        RemoteViews wide = fill(context, scene, R.layout.shrine_widget_wide);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            // 縦と横の両方の大きさを渡しておくと、画面を回したときも端末が選び直す
            ArrayList<SizeF> sizes = options.getParcelableArrayList(AppWidgetManager.OPTION_APPWIDGET_SIZES);
            if (sizes != null && !sizes.isEmpty()) {
                Map<SizeF, RemoteViews> views = new HashMap<>();
                for (SizeF size : sizes) views.put(size, isWide(size.getWidth(), size.getHeight()) ? wide : tall);
                return new RemoteViews(views);
            }
        }
        // 縦に持ったときの大きさは、幅の最小と高さの最大
        int width = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH);
        int height = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT);
        return isWide(width, height) ? wide : tall;
    }

    private static boolean isWide(float width, float height) {
        return height > 0 && width / height > WIDE;
    }

    private static RemoteViews fill(Context context, Scene scene, int layout) {
        RemoteViews views = new RemoteViews(context.getPackageName(), layout);
        views.setInt(android.R.id.background, "setBackgroundResource", scene.background);
        if (scene.art != null) views.setImageViewBitmap(R.id.widget_art, scene.art);
        if (scene.name != null) {
            views.setTextViewText(R.id.widget_name, scene.name);
            views.setTextViewText(R.id.widget_title, scene.title);
            views.setTextViewText(R.id.widget_note, scene.note);
        }
        views.setTextColor(R.id.widget_title, scene.ink);
        views.setTextColor(R.id.widget_note, scene.ink);

        Intent intent = new Intent(Intent.ACTION_VIEW, PRAY, context, MainActivity.class);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        views.setOnClickPendingIntent(android.R.id.background, PendingIntent.getActivity(context, 0, intent, flags));
        return views;
    }

    /** 今の時刻に出すもの。まだアプリを開いていなければ、見本のままにする */
    private static final class Scene {

        int background = R.drawable.widget_sky_day;
        int ink = INK;
        Bitmap art;
        String name;
        String title;
        String note;

        Scene(Context context) {
            JSONObject data = WidgetStore.read(context);
            JSONArray skies = data == null ? null : data.optJSONArray("skies");
            JSONObject line = data == null ? null : currentLine(data.optJSONArray("lines"));
            if (skies == null || line == null) return;

            String sky = skies.optString(Calendar.getInstance().get(Calendar.HOUR_OF_DAY));
            Bitmap image = BitmapFactory.decodeFile(WidgetStore.image(context, currentImage(data.optJSONArray("visits"), sky)).getPath());
            if (image == null) image = BitmapFactory.decodeFile(WidgetStore.image(context, sky).getPath());
            if (image == null) return;
            art = image;
            background = backgroundOf(sky);
            ink = sky.equals("dusk") || sky.equals("night") ? PALE : INK;
            name = data.optString("name");
            title = line.optString("title");
            note = line.optString("note");
        }

        private static JSONObject currentLine(JSONArray lines) {
            if (lines == null) return null;
            long now = System.currentTimeMillis();
            for (int i = 0; i < lines.length(); i += 1) {
                JSONObject line = lines.optJSONObject(i);
                if (line != null && now < line.optLong("until", Long.MAX_VALUE)) return line;
            }
            return null;
        }

        /** 来客のいる間はその絵、いなければ空の絵。前の版で保存したものには visits が無い */
        private static String currentImage(JSONArray visits, String sky) {
            if (visits == null) return sky;
            long now = System.currentTimeMillis();
            for (int i = 0; i < visits.length(); i += 1) {
                JSONObject visit = visits.optJSONObject(i);
                if (visit != null && visit.optLong("from") <= now && now < visit.optLong("until")) return visit.optString("image", sky);
            }
            return sky;
        }

        private static int backgroundOf(String sky) {
            switch (sky) {
                case "dawn":
                    return R.drawable.widget_sky_dawn;
                case "dusk":
                    return R.drawable.widget_sky_dusk;
                case "night":
                    return R.drawable.widget_sky_night;
                default:
                    return R.drawable.widget_sky_day;
            }
        }
    }
}
