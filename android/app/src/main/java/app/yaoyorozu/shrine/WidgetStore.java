package app.yaoyorozu.shrine;

import android.content.Context;
import android.util.AtomicFile;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import org.json.JSONException;
import org.json.JSONObject;

/** ウィジェットに出すものの置き場所。中身は src/utils/widget.ts の WidgetData と、空ごとの絵 */
final class WidgetStore {

    private WidgetStore() {}

    private static File file(Context context, String name) {
        return new File(new File(context.getFilesDir(), "widget"), name);
    }

    static File image(Context context, String name) {
        return file(context, name + ".png");
    }

    /** まだ保存していないか、読めなければ null */
    static JSONObject read(Context context) {
        try {
            byte[] bytes = new AtomicFile(file(context, "data.json")).readFully();
            return new JSONObject(new String(bytes, StandardCharsets.UTF_8));
        } catch (IOException | JSONException error) {
            return null;
        }
    }

    static void writeData(Context context, String data) throws IOException {
        write(file(context, "data.json"), data.getBytes(StandardCharsets.UTF_8));
    }

    /** 書いている途中でウィジェットが読んでも、欠けた中身を見せない */
    static void write(File target, byte[] bytes) throws IOException {
        File folder = target.getParentFile();
        if (folder != null && !folder.isDirectory() && !folder.mkdirs()) throw new IOException("Cannot create " + folder);
        AtomicFile atomic = new AtomicFile(target);
        FileOutputStream stream = atomic.startWrite();
        try {
            stream.write(bytes);
            atomic.finishWrite(stream);
        } catch (IOException error) {
            atomic.failWrite(stream);
            throw error;
        }
    }
}
