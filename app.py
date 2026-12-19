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


@app.get("/api/search/artists")
def search_artists():
    query = (request.args.get("q") or "").strip()
    page = int(request.args.get("page", 0))
    limit = int(request.args.get("limit", 20))
    if not query:
        return jsonify({"error": "A search query is required."}), 400

    try:
        from ytmusicapi import YTMusic

        results = YTMusic().search(query, filter="artists", limit=limit)
        artists = []
        for item in results:
            browse_id = item.get("browseId")
            if not browse_id:
                continue

            thumbnails = item.get("thumbnails") or []
            thumbnail = thumbnails[-1].get("url") if thumbnails else ""

            artists.append({
                "id": str(browse_id),
                "name": str(item.get("artist") or item.get("name") or "Unknown Artist"),
                "thumbnail": thumbnail,
                "subscribers": item.get("subscribers", 0),
            })

        return jsonify({"artists": artists})
    except Exception as exc:
        app.logger.exception("ytmusicapi artist search failed")
        return jsonify({"error": "The catalogue did not answer. Retry in a moment."}), 502


@app.get("/api/artist/<artist_id>")
def get_artist(artist_id):
    try:
        from ytmusicapi import YTMusic

        music = YTMusic()
        artist = music.get_artist(artist_id)

        # Get top tracks
        top_tracks = []
        for track in artist.get("songs", {}).get("results", [])[:20]:
            video_id = track.get("videoId")
            if not video_id:
                continue
            thumbnails = track.get("thumbnails") or []
            top_tracks.append({
                "id": str(video_id),
                "title": str(track.get("title") or "Unknown"),
                "artist": str(artist.get("name") or "Unknown Artist"),
                "thumbnail": thumbnails[-1].get("url") if thumbnails else "",
                "duration": str(track.get("duration") or ""),
            })

        # Get albums
        albums = []
        for album in artist.get("albums", {}).get("results", [])[:10]:
            browse_id = album.get("browseId")
            if not browse_id:
                continue
            thumbnails = album.get("thumbnails") or []
            albums.append({
                "id": str(browse_id),
                "title": str(album.get("title") or "Unknown Album"),
                "artist": str(artist.get("name") or "Unknown Artist"),
                "thumbnail": thumbnails[-1].get("url") if thumbnails else "",
                "year": str(album.get("year") or ""),
            })

        # Get related artists
        related = []
        for rel in artist.get("related", {}).get("results", [])[:10]:
            browse_id = rel.get("browseId")
            if not browse_id:
                continue
            thumbnails = rel.get("thumbnails") or []
            related.append({
                "id": str(browse_id),
                "name": str(rel.get("name") or "Unknown Artist"),
                "thumbnail": thumbnails[-1].get("url") if thumbnails else "",
            })

        thumbnails = artist.get("thumbnails") or []
        banner = artist.get("banner", {}).get("url") if artist.get("banner") else ""

        return jsonify({
            "artist": {
                "id": artist_id,
                "name": artist.get("name", "Unknown Artist"),
                "thumbnail": thumbnails[-1].get("url") if thumbnails else "",
                "banner": banner,
                "description": artist.get("description", ""),
                "subscribers": artist.get("subscribers", 0),
                "topTracks": top_tracks,
                "albums": albums,
                "relatedArtists": related,
            }
        })
    except Exception as exc:
        app.logger.exception("ytmusicapi get artist failed")
        return jsonify({"error": "Failed to load artist"}), 502


@app.get("/api/artist/<artist_id>/top-tracks")
def get_artist_top_tracks(artist_id):
    limit = int(request.args.get("limit", 20))
    try:
        from ytmusicapi import YTMusic
        music = YTMusic()
        artist = music.get_artist(artist_id)
        tracks = []
        for track in artist.get("songs", {}).get("results", [])[:limit]:
            video_id = track.get("videoId")
            if not video_id:
                continue
            thumbnails = track.get("thumbnails") or []
            tracks.append({
                "id": str(video_id),
                "title": str(track.get("title") or "Unknown"),
                "artist": str(artist.get("name") or "Unknown Artist"),
                "thumbnail": thumbnails[-1].get("url") if thumbnails else "",
                "duration": str(track.get("duration") or ""),
            })
        return jsonify({"tracks": tracks})
    except Exception as exc:
        app.logger.exception("ytmusicapi artist top tracks failed")
        return jsonify({"error": "Failed to load tracks"}), 502


@app.get("/api/artist/<artist_id>/albums")
def get_artist_albums(artist_id):
    limit = int(request.args.get("limit", 20))
    try:
        from ytmusicapi import YTMusic
        music = YTMusic()
        artist = music.get_artist(artist_id)
        albums = []
        for album in artist.get("albums", {}).get("results", [])[:limit]:
            browse_id = album.get("browseId")
            if not browse_id:
                continue
            thumbnails = album.get("thumbnails") or []
            albums.append({
                "id": str(browse_id),
                "title": str(album.get("title") or "Unknown Album"),
                "artist": str(artist.get("name") or "Unknown Artist"),
                "thumbnail": thumbnails[-1].get("url") if thumbnails else "",
                "year": str(album.get("year") or ""),
            })
        return jsonify({"albums": albums})
    except Exception as exc:
        app.logger.exception("ytmusicapi artist albums failed")
        return jsonify({"error": "Failed to load albums"}), 502


@app.get("/api/artist/<artist_id>/related")
def get_related_artists(artist_id):
    limit = int(request.args.get("limit", 10))
    try:
        from ytmusicapi import YTMusic
        music = YTMusic()
        artist = music.get_artist(artist_id)
        related = []
        for rel in artist.get("related", {}).get("results", [])[:limit]:
            browse_id = rel.get("browseId")
            if not browse_id:
                continue
            thumbnails = rel.get("thumbnails") or []
            related.append({
                "id": str(browse_id),
                "name": str(rel.get("name") or "Unknown Artist"),
                "thumbnail": thumbnails[-1].get("url") if thumbnails else "",
            })
        return jsonify({"artists": related})
    except Exception as exc:
        app.logger.exception("ytmusicapi related artists failed")
        return jsonify({"error": "Failed to load related artists"}), 502


@app.get("/api/search/playlists")
def search_playlists():
    query = (request.args.get("q") or "").strip()
    page = int(request.args.get("page", 0))
    limit = int(request.args.get("limit", 20))
    if not query:
        return jsonify({"error": "A search query is required."}), 400

    try:
        from ytmusicapi import YTMusic

        results = YTMusic().search(query, filter="playlists", limit=limit)
        playlists = []
        for item in results:
            browse_id = item.get("browseId")
            if not browse_id:
                continue
            thumbnails = item.get("thumbnails") or []
            playlists.append({
                "id": str(browse_id),
                "title": str(item.get("title") or "Unknown Playlist"),
                "description": str(item.get("description") or ""),
                "image": thumbnails,
                "songCount": item.get("itemCount", 0),
            })
        return jsonify({"playlists": playlists})
    except Exception as exc:
        app.logger.exception("ytmusicapi playlist search failed")
        return jsonify({"error": "The catalogue did not answer. Retry in a moment."}), 502


@app.get("/api/search/albums")
def search_albums():
    query = (request.args.get("q") or "").strip()
    page = int(request.args.get("page", 0))
    limit = int(request.args.get("limit", 20))
    if not query:
        return jsonify({"error": "A search query is required."}), 400

    try:
        from ytmusicapi import YTMusic

        results = YTMusic().search(query, filter="albums", limit=limit)
        albums = []
        for item in results:
            browse_id = item.get("browseId")
            if not browse_id:
                continue
            thumbnails = item.get("thumbnails") or []
            albums.append({
                "id": str(browse_id),
                "title": str(item.get("title") or "Unknown Album"),
                "artist": str(item.get("artists", [{}])[0].get("name") or "Unknown Artist"),
                "thumbnail": thumbnails[-1].get("url") if thumbnails else "",
                "year": str(item.get("year") or ""),
            })
        return jsonify({"albums": albums})
    except Exception as exc:
        app.logger.exception("ytmusicapi album search failed")
        return jsonify({"error": "The catalogue did not answer. Retry in a moment."}), 502


@app.get("/api/playlist/<playlist_id>")
def get_playlist(playlist_id):
    try:
        from ytmusicapi import YTMusic
        music = YTMusic()
        playlist = music.get_playlist(playlist_id, limit=100)
        tracks = []
        for track in playlist.get("tracks", []):
            video_id = track.get("videoId")
            if not video_id:
                continue
            thumbnails = track.get("thumbnails") or []
            artists = track.get("artists") or []
            artist = ", ".join(str(a.get("name") or "") for a in artists) or "Unknown Artist"
            tracks.append({
                "id": str(video_id),
                "title": str(track.get("title") or "Unknown"),
                "artist": artist,
                "thumbnail": thumbnails[-1].get("url") if thumbnails else "",
                "duration": str(track.get("duration") or ""),
            })
        thumbnails = playlist.get("thumbnails") or []
        return jsonify({
            "playlist": {
                "id": playlist_id,
                "name": playlist.get("title", "Unknown Playlist"),
                "description": playlist.get("description", ""),
                "image": thumbnails,
                "songCount": len(tracks),
                "songs": tracks,
            }
        })
    except Exception as exc:
        app.logger.exception("ytmusicapi get playlist failed")
        return jsonify({"error": "Failed to load playlist"}), 502


@app.get("/api/album/<album_id>")
def get_album(album_id):
    try:
        from ytmusicapi import YTMusic
        music = YTMusic()
        album = music.get_album(album_id)
        tracks = []
        for track in album.get("tracks", []):
            video_id = track.get("videoId")
            if not video_id:
                continue
            thumbnails = track.get("thumbnails") or []
            artists = track.get("artists") or []
            artist = ", ".join(str(a.get("name") or "") for a in artists) or "Unknown Artist"
            tracks.append({
                "id": str(video_id),
                "title": str(track.get("title") or "Unknown"),
                "artist": artist,
                "thumbnail": thumbnails[-1].get("url") if thumbnails else "",
                "duration": str(track.get("duration") or ""),
            })
        thumbnails = album.get("thumbnails") or []
        return jsonify({
            "album": {
                "id": album_id,
                "name": album.get("title", "Unknown Album"),
                "artist": str(album.get("artists", [{}])[0].get("name") or "Unknown Artist"),
                "image": thumbnails,
                "year": str(album.get("year") or ""),
                "songCount": len(tracks),
                "songs": tracks,
            }
        })
    except Exception as exc:
        app.logger.exception("ytmusicapi get album failed")
        return jsonify({"error": "Failed to load album"}), 502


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
