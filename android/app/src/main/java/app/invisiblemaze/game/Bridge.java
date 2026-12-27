package app.invisiblemaze.game;

import android.app.Activity;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.JavascriptInterface;

import androidx.core.content.FileProvider;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;

/** What the game may ask of the tablet that a page inside an app can't do by itself. See src/app/android.ts. */
final class Bridge {
    private final Activity activity;

    Bridge(Activity activity) {
        this.activity = activity;
    }

    /** Older Androids would need a permission to save, so there the share sheet does it. */
    @JavascriptInterface
    public boolean canSave() {
        return Build.VERSION.SDK_INT >= 29;
    }

    /** Puts a picture with the downloads. */
    @JavascriptInterface
    public boolean savePicture(String name, String base64) {
        if (Build.VERSION.SDK_INT < 29) return false;
        ContentResolver files = activity.getContentResolver();
        ContentValues about = new ContentValues();
        about.put(MediaStore.MediaColumns.DISPLAY_NAME, plain(name));
        about.put(MediaStore.MediaColumns.MIME_TYPE, "image/png");
        about.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
        Uri file = null;
        try {
            file = files.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, about);
            if (file == null) return false;
            try (OutputStream out = files.openOutputStream(file)) {
                if (out == null) throw new IOException("No file to write to");
                out.write(Base64.decode(base64, Base64.DEFAULT));
            }
            return true;
        } catch (IOException | RuntimeException e) {
            if (file != null) files.delete(file, null, null);
            return false;
        }
    }

    /** Opens the share sheet with a picture and some words. */
    @JavascriptInterface
    public boolean sharePicture(String name, String base64, String words) {
        try {
            File folder = new File(activity.getCacheDir(), "pictures");
            if (!folder.isDirectory() && !folder.mkdirs()) return false;
            File file = new File(folder, plain(name));
            try (OutputStream out = new FileOutputStream(file)) {
                out.write(Base64.decode(base64, Base64.DEFAULT));
            }
            Uri uri = FileProvider.getUriForFile(activity, activity.getPackageName() + ".pictures", file);
            Intent send = new Intent(Intent.ACTION_SEND)
                    .setType("image/png")
                    .putExtra(Intent.EXTRA_STREAM, uri)
                    .putExtra(Intent.EXTRA_TEXT, words)
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            // Lets the share sheet itself show the picture.
            send.setClipData(ClipData.newRawUri(null, uri));
            activity.runOnUiThread(() -> activity.startActivity(Intent.createChooser(send, null)));
            return true;
        } catch (IOException | RuntimeException e) {
            return false;
        }
    }

    private static String plain(String name) {
        return name.replaceAll("[^A-Za-z0-9._-]", "_");
    }
}
