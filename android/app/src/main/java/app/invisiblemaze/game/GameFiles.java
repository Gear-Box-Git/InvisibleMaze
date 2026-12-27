package app.invisiblemaze.game;

import android.content.res.AssetManager;
import android.net.Uri;
import android.webkit.WebResourceResponse;

import java.io.IOException;
import java.util.Map;

/**
 * Serves the game from inside the app at an https address, because browsers block modules and saved data on plain files.
 * Google keeps this domain free for exactly this, so it can never be a real site.
 */
final class GameFiles {
    private static final String HOST = "appassets.androidplatform.net";
    static final String HOME = "https://" + HOST + "/index.html";

    private static final Map<String, String> TYPES = Map.of(
            "html", "text/html",
            "js", "text/javascript",
            "css", "text/css",
            "woff2", "font/woff2",
            "woff", "font/woff",
            "png", "image/png",
            "svg", "image/svg+xml");

    private GameFiles() {}

    static boolean isGame(Uri url) {
        return "https".equals(url.getScheme()) && HOST.equals(url.getHost());
    }

    /** The file asked for, or null for an address outside the game, which then goes to the internet. */
    static WebResourceResponse answer(AssetManager assets, Uri url) {
        if (!isGame(url)) return null;
        String path = url.getPath();
        String type = path == null ? null : TYPES.get(path.substring(path.lastIndexOf('.') + 1));
        try {
            if (type != null) return new WebResourceResponse(type, "utf-8", assets.open("game" + path));
        } catch (IOException e) {
            // Not there.
        }
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, null);
    }
}
