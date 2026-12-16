import os
from pathlib import Path
from flask import Flask, jsonify, request, send_from_directory

APP_ROOT = Path(__file__).resolve().parent
FRONTEND_ROOT = APP_ROOT / "hach-music"

app = Flask(__name__, static_folder=None)


@app.get("/api/health")
def health():
    return jsonify({"ok": True})


def youtube_thumbnail(thumbnails):
    if not isinstance(thumbnails, list) or not thumbnails:
        return ""
    return str(thumbnails[-1].get("url", "") if isinstance(thumbnails[-1], dict) else "")


@app.get("/api/search")
def search():
    query = (request.args.get("q") or "").strip()
    if not query:
        return jsonify({"error": "A search query is required."}), 400

    try:
        from ytmusicapi import YTMusic

        results = YTMusic().search(query, filter="songs", limit=20)
        tracks = []
        for item in results:
            video_id = item.get("videoId")
            if not video_id:
                continue

            artists = item.get("artists") or []
            artist = ", ".join(
                str(name)
                for name in (artist.get("name") for artist in artists)
                if name
            ) or "Unknown Artist"

            tracks.append({
                "id": str(video_id),
                "title": str(item.get("title") or "Unknown title"),
                "artist": artist,
                "duration": str(item.get("duration") or ""),
                "thumbnail": youtube_thumbnail(item.get("thumbnails")),
            })

        return jsonify({"tracks": tracks})
    except Exception as exc:
        app.logger.exception("ytmusicapi search failed")
        return jsonify({
            "error": "The catalogue did not answer. Retry in a moment."
        }), 502


@app.get("/api/download/<video_id>")
def download(video_id):
    """Redirect to the YouTube video so the user can download/save the track."""
    if not video_id:
        return jsonify({"error": "A video id is required."}), 400
    return jsonify({
        "url": f"https://www.youtube.com/watch?v={video_id}",
        "video_id": video_id,
    })


@app.get("/api/lyrics")
def lyrics():
    video_id = (request.args.get("id") or "").strip()
    if not video_id:
        return jsonify({"error": "A video id is required."}), 400

    try:
        from ytmusicapi import YTMusic

        music = YTMusic()
        watch = music.get_watch_playlist(video_id)
        browse_id = (watch or {}).get("lyrics")
        if not browse_id:
            return jsonify({"lyrics": None})

        result = music.get_lyrics(browse_id)
        text = (result or {}).get("lyrics")
        return jsonify({"lyrics": text or None})
    except Exception as exc:
        app.logger.exception("ytmusicapi lyrics failed")
        return jsonify({"lyrics": None})


@app.get("/")
def index():
    return send_from_directory(FRONTEND_ROOT, "index.html")


@app.get("/<path:relative_path>")
def frontend(relative_path):
    return send_from_directory(FRONTEND_ROOT, relative_path)


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "5174"))
    app.run(host="0.0.0.0", port=port)
