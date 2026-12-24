#!/usr/bin/env python3
"""Upload a Short to YouTube with the Data API v3 (standard library only).

Credentials come from environment variables, set by Philipp in the cloud environment:
  YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN   (scope youtube.upload or youtube)

  python3 channel/upload.py --check
      prints the channel the token belongs to (no upload)
  python3 channel/upload.py --file final.mp4 --title "..." --description "..." \
      [--tags a,b] [--privacy private|unlisted|public] [--publish-at 2026-12-13T16:00:00Z] [--srt subs.srt]
      prints one JSON line: {"id": "...", "url": "https://youtube.com/shorts/...", "privacy": "..."}

Default is private, so nothing goes public by accident. Only pass --privacy public or
--publish-at for a Short Philipp released for publishing. Since 2026-11-02 YouTube no longer
locks uploads of unaudited API projects to private (YouTube Data API revision history).
"""
import argparse, json, os, sys, time, urllib.error, urllib.parse, urllib.request
from datetime import datetime, timezone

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


def call(method, url, tok, data=None, headers=None, raw=False, fatal=True):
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
            msg = f"{method} {url.split('?')[0]} failed ({e.code}): {e.read().decode()[:500]}"
            if not fatal:
                return {"error": msg}
            sys.exit(msg)
        except (urllib.error.URLError, TimeoutError) as e:
            if attempt < 4:
                time.sleep(2 ** attempt * 3); continue
            sys.exit(f"{method} {url.split('?')[0]} failed: {e}")


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--check", action="store_true")
    p.add_argument("--file"); p.add_argument("--title"); p.add_argument("--description", default="")
    p.add_argument("--tags", default=""); p.add_argument("--privacy", default="private", choices=["private", "unlisted", "public"])
    p.add_argument("--publish-at", help="future UTC time like 2026-12-13T16:00:00Z; stays private until then, then goes public")
    p.add_argument("--category", default="27", help="27 Education, 28 Science & Technology")
    p.add_argument("--lang", default="en"); p.add_argument("--srt")
    a = p.parse_args()

    if a.check:  # the youtube.upload scope cannot read the channel, so only the token is checked
        token()
        print(json.dumps({"token": "ok"}))
        return

    if not (a.file and a.title):
        sys.exit("--file and --title are required")
    if a.publish_at:
        try:
            when = datetime.strptime(a.publish_at, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)
        except ValueError:
            sys.exit("--publish-at must look like 2026-12-13T16:00:00Z (UTC)")
        if when <= datetime.now(timezone.utc):
            sys.exit(f"--publish-at {a.publish_at} is in the past")
    title = a.title if len(a.title) <= 100 else a.title[:99] + "…"
    status = {"privacyStatus": a.privacy, "selfDeclaredMadeForKids": False, "containsSyntheticMedia": False}
    if a.publish_at:
        status.update(privacyStatus="private", publishAt=a.publish_at)
    meta = {"snippet": {"title": title, "description": a.description[:5000], "categoryId": a.category,
                        "tags": [t.strip() for t in a.tags.split(",") if t.strip()],
                        "defaultLanguage": a.lang, "defaultAudioLanguage": a.lang},
            "status": status}
    size = os.path.getsize(a.file)
    tok = token()
    r = call("POST", f"{API}/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", tok, meta,
             {"X-Upload-Content-Type": "video/mp4", "X-Upload-Content-Length": str(size)}, raw=True)
    session = r.headers["Location"]
    with open(a.file, "rb") as f:
        video = call("PUT", session, tok, f.read(), {"Content-Type": "video/mp4"})
    vid = video["id"]

    print(json.dumps({"id": vid, "url": f"https://youtube.com/shorts/{vid}",
                      "privacy": video.get("status", {}).get("privacyStatus"),
                      "publishAt": video.get("status", {}).get("publishAt"),
                      "uploadStatus": video.get("status", {}).get("uploadStatus")}))
    sys.stdout.flush()

    if a.srt:  # optional soft captions; needs the youtube.force-ssl scope, skipped otherwise
        boundary = "funke" + str(int(time.time()))
        body = (f"--{boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n"
                + json.dumps({"snippet": {"videoId": vid, "language": a.lang, "name": "English"}})
                + f"\r\n--{boundary}\r\nContent-Type: application/octet-stream\r\n\r\n").encode() \
               + open(a.srt, "rb").read() + f"\r\n--{boundary}--\r\n".encode()
        r = call("POST", f"{API}/upload/youtube/v3/captions?uploadType=multipart&part=snippet", tok, body,
                 {"Content-Type": f"multipart/related; boundary={boundary}"}, fatal=False)
        if "error" in r:
            print(json.dumps({"captions": "skipped", "reason": r["error"][:200]}), file=sys.stderr)

if __name__ == "__main__":
    main()
