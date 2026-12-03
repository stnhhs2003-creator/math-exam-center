"""Standalone V0.2 preview. Run python preview.py on the test workstation."""
import argparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from xml.parsers.expat import ExpatError
from xml.etree.ElementTree import ParseError
from zipfile import BadZipFile

from layout_engine import MODES, correct
from test_layout import fixture

DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
LIMIT = 20 * 1024 * 1024


class Handler(BaseHTTPRequestHandler):
    def setup(self):
        self.request.settimeout(20)
        super().setup()

    def reply(self, code, content, media="text/plain; charset=utf-8"):
        if isinstance(content, str):
            content = content.encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", media)
        self.send_header("Content-Length", str(len(content)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        if media == DOCX:
            self.send_header("Content-Disposition", "attachment; filename=exam.docx")
        self.end_headers()
        self.wfile.write(content)

    def do_GET(self):
        if self.path == "/":
            self.reply(200, Path(__file__).with_name("index.html").read_bytes(),
                       "text/html; charset=utf-8")
        elif self.path == "/sample.docx":
            self.reply(200, fixture(), DOCX)
        else:
            self.reply(404, "找不到此頁面。")

    def do_POST(self):
        mode = self.path.removeprefix("/correct/")
        if not self.path.startswith("/correct/") or mode not in MODES:
            self.reply(404, "找不到指定的版面。")
            return
        if self.headers.get("Content-Type") != "application/octet-stream":
            self.reply(415, "請從操作頁選取 Word 文件。")
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= LIMIT:
                self.reply(413, "請上傳 20 MB 以內的 Word 文件。")
                return
            result = correct(self.rfile.read(length), mode)
        except (ValueError, BadZipFile, ParseError, ExpatError, KeyError, NotImplementedError) as exc:
            self.reply(422, f"無法處理這份 Word 文件（{exc}）。")
            return
        self.reply(200, result, DOCX)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8765)
    args = parser.parse_args()
    with ThreadingHTTPServer((args.host, args.port), Handler) as server:
        print(f"Preview listening on http://{args.host}:{args.port}/", flush=True)
        server.serve_forever()
