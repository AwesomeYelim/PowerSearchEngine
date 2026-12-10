"""당근마켓 검색 프록시 (PowerSearchEngine 용).

당근 검색 페이지는 다른 사이트의 브라우저 요청을 허용하지 않는다(CORS). 이 서버가 대신 페이지를 받아
그 안의 검색 결과만 JSON 으로 돌려준다.

  GET /daangn?q=<검색어>  ->  {"items": [{"title", "price", "img", "link", "region", "time"}, ...]}

- 127.0.0.1 에만 붙는다. 밖에서는 Tailscale Funnel 이 이 포트 하나만 공개한다.
- 부를 수 있는 곳은 ALLOW 의 Origin 뿐이고, 가는 곳은 당근 검색 주소 하나로 고정이다(임의 URL 을 대신 받아 주지 않는다).
- 같은 검색어는 60초 동안 저장해 둔 결과를 쓴다. 전체 요청은 1분에 40번까지.
표준 라이브러리만 쓴다.
"""
import json
import re
import sys
import time
import urllib.parse
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8790
ALLOW = ("https://awesomeyelim.github.io", "http://localhost:3000", "http://localhost:3456")
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"
CACHE, HITS = {}, []


def walk(node, out):
    """the page's embedded state: every object that looks like a listing (title + price + createdAt)"""
    if isinstance(node, dict):
        if "title" in node and "price" in node and "createdAt" in node and ("href" in node or "id" in node):
            out.append(node)
        else:
            for v in node.values():
                walk(v, out)
    elif isinstance(node, list):
        for v in node:
            walk(v, out)


def to_time(iso):
    try:
        return int(time.mktime(time.strptime(iso[:19], "%Y-%m-%dT%H:%M:%S"))) - time.timezone  # the page gives UTC
    except (ValueError, TypeError):
        return 0


def search(q):
    url = "https://www.daangn.com/kr/search/buy-sell/?q=" + urllib.parse.quote(q)
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "ko-KR,ko;q=0.9"})
    html = urllib.request.urlopen(req, timeout=12).read().decode("utf-8", "replace")
    items = []
    m = re.search(r"window\.__remixContext\s*=\s*(\{.*?\});</script>", html, re.S)
    if m:
        found = []
        try:
            walk(json.loads(m.group(1)), found)
        except ValueError:
            found = []
        for a in found:
            region = a.get("region") or {}
            link = a.get("href") or ""
            items.append({"title": a.get("title") or "", "price": str(a.get("price") or ""), "img": a.get("thumbnail") or "",
                          "link": link if link.startswith("http") else "https://www.daangn.com" + link,
                          "region": (region.get("name") if isinstance(region, dict) else str(region)) or "", "time": to_time(a.get("createdAt"))})
    if not items:  # fallback: the schema.org list in the page (no time, no region)
        m = re.search(r'<script type="application/ld\+json">(.*?)</script>', html, re.S)
        if m:
            try:
                for e in json.loads(m.group(1)).get("itemListElement", []):
                    it = e.get("item") or {}
                    items.append({"title": it.get("name") or "", "price": str((it.get("offers") or {}).get("price") or ""), "img": it.get("image") or "",
                                  "link": it.get("url") or "", "region": "", "time": 0})
            except (ValueError, AttributeError):
                pass
    return items


class H(BaseHTTPRequestHandler):
    def send(self, code, body, origin):
        data = json.dumps(body, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        if origin in ALLOW:
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Vary", "Origin")
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        u = urllib.parse.urlparse(self.path)
        origin = self.headers.get("Origin", "")
        if u.path != "/daangn":
            return self.send(404, {"error": "not found"}, origin)
        if origin and origin not in ALLOW:
            return self.send(403, {"error": "origin not allowed"}, origin)
        q = (urllib.parse.parse_qs(u.query).get("q") or [""])[0].strip()
        if not q or len(q) > 60:
            return self.send(400, {"error": "q is required (60 characters at most)"}, origin)
        now = time.time()
        hit = CACHE.get(q)
        if hit and now - hit[0] < 60:
            return self.send(200, {"items": hit[1], "cached": True}, origin)
        HITS[:] = [t for t in HITS if now - t < 60]
        if len(HITS) >= 40:
            return self.send(429, {"error": "too many requests"}, origin)
        HITS.append(now)
        try:
            items = search(q)
        except Exception as e:  # upstream refused or changed: say so, the page shows that Daangn could not be read
            return self.send(502, {"error": "daangn request failed: " + type(e).__name__}, origin)
        if len(CACHE) > 300:
            CACHE.clear()
        CACHE[q] = (now, items)
        self.send(200, {"items": items}, origin)

    def log_message(self, fmt, *args):  # journald: status only, no query text
        sys.stderr.write("%s %s\n" % (self.command, args[1] if len(args) > 1 else ""))


if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", PORT), H).serve_forever()
