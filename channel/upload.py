#!/usr/bin/env python3
"""Upload a Short to YouTube with the Data API v3 (standard library only).

Credentials come from environment variables, set by Philipp in the cloud environment:
  YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN   (scope youtube.upload or youtube)

  python3 channel/upload.py --check
      prints the channel the token belongs to (no upload)
  python3 channel/upload.py --file final.mp4 --title "..." --description "..." \
      [--tags a,b] [--privacy private|unlisted|public] [--publish-at 2026-12-13T16:00:00Z] [--srt subs.srt]
      prints one JSON line: {"id": "...", "url": "https://youtube.com/shorts/...", "privacy": "..."}

Note: until the API project has passed YouTube's compliance audit, every video it
uploads is locked to private, whatever --privacy says. Philipp then publishes it by hand.
"""
import argparse, json, os, sys, time, urllib.error, urllib.parse, urllib.request

API = "https://www.googleapis.com"


def token():
    missing = [k for k in ("YT_CLIENT_ID", "YT_CLIENT_SECRET", "YT_REFRESH_TOKEN") if not os.environ.get(k)]
    if missing:
        sys.exit("missing environment variables: " + ", ".join(missing))
    body = urllib.parse.urlencode({
        "client_id": os.environ["YT_CLIENT_ID"], "client_secret": os.environ["YT_CLIENT_SECRET"],
        "refresh_token": os.environ["YT_REFRESH_TOKEN"], "grant_type": "refresh_token"}).encode()
    try:
        with urllib.request.urlopen("https://oauth2.googleapis.com/token", body, timeout=30) as r:
            return json.load(r)["access_token"]
    except urllib.error.HTTPError as e:
        sys.exit(f"token refresh failed ({e.code}): {e.read().decode()[:300]} "
                 "- if invalid_grant: the consent screen may still be in Testing (tokens expire after 7 days)")


def call(method, url, tok, data=None, headers=None, raw=False):
    h = {"Authorization": f"Bearer {tok}", **(headers or {})}
    if data is not None and not isinstance(data, bytes):
        data = json.dumps(data).encode(); h.setdefault("Content-Type", "application/json; charset=UTF-8")
    req = urllib.request.Request(url, data=data, headers=h, method=method)
    for attempt in range(5):
        try:
            with urllib.request.urlopen(req, timeout=300) as r:
                return r if raw else json.load(r)
        except urllib.error.HTTPError as e:
            if e.code in (500, 502, 503, 504) and attempt < 4:
                time.sleep(2 ** attempt * 3); continue
            sys.exit(f"{method} {url.split('?')[0]} failed ({e.code}): {e.read().decode()[:500]}")
        except (urllib.error.URLError, TimeoutError) as e:
            if attempt < 4:
                time.sleep(2 ** attempt * 3); continue
            sys.exit(f"{method} {url.split('?')[0]} failed: {e}")


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--check", action="store_true")
    p.add_argument("--file"); p.add_argument("--title"); p.add_argument("--description", default="")
    p.add_argument("--tags", default=""); p.add_argument("--privacy", default="private")
    p.add_argument("--publish-at", help="ISO time; needs --privacy private, publishes then")
    p.add_argument("--category", default="27", help="27 Education, 28 Science & Technology")
    p.add_argument("--lang", default="en"); p.add_argument("--srt")
    a = p.parse_args()
    tok = token()

    if a.check:
        r = call("GET", f"{API}/youtube/v3/channels?part=snippet,status&mine=true", tok)
        items = r.get("items") or []
        if not items:
            sys.exit("token works, but this Google account has no YouTube channel yet")
        c = items[0]
        print(json.dumps({"channel": c["snippet"]["title"], "id": c["id"],
                          "handle": c["snippet"].get("customUrl"), "status": c.get("status", {})}, ensure_ascii=False))
        return

    if not (a.file and a.title):
        sys.exit("--file and --title are required")
    title = a.title if len(a.title) <= 100 else a.title[:99] + "…"
    status = {"privacyStatus": a.privacy, "selfDeclaredMadeForKids": False, "containsSyntheticMedia": False}
    if a.publish_at:
        status.update(privacyStatus="private", publishAt=a.publish_at)
    meta = {"snippet": {"title": title, "description": a.description[:5000], "categoryId": a.category,
                        "tags": [t.strip() for t in a.tags.split(",") if t.strip()],
                        "defaultLanguage": a.lang, "defaultAudioLanguage": a.lang},
            "status": status}
    size = os.path.getsize(a.file)
    r = call("POST", f"{API}/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", tok, meta,
             {"X-Upload-Content-Type": "video/mp4", "X-Upload-Content-Length": str(size)}, raw=True)
    session = r.headers["Location"]
    with open(a.file, "rb") as f:
        video = call("PUT", session, tok, f.read(), {"Content-Type": "video/mp4"})
    vid = video["id"]

    if a.srt:  # optional soft captions in addition to the burned-in ones
        boundary = "funke" + str(int(time.time()))
        body = (f"--{boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n"
                + json.dumps({"snippet": {"videoId": vid, "language": a.lang, "name": "English"}})
                + f"\r\n--{boundary}\r\nContent-Type: application/octet-stream\r\n\r\n").encode() \
               + open(a.srt, "rb").read() + f"\r\n--{boundary}--\r\n".encode()
        call("POST", f"{API}/upload/youtube/v3/captions?uploadType=multipart&part=snippet", tok, body,
             {"Content-Type": f"multipart/related; boundary={boundary}"})

    print(json.dumps({"id": vid, "url": f"https://youtube.com/shorts/{vid}",
                      "privacy": video.get("status", {}).get("privacyStatus"),
                      "uploadStatus": video.get("status", {}).get("uploadStatus")}))


if __name__ == "__main__":
    main()
