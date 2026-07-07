#!/usr/bin/env python3
import argparse
import html
import subprocess
import time
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse


HTML = """<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Android Emulator Mirror</title>
  <style>
    body {
      margin: 0;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
      background: #111827;
      color: #f9fafb;
      font: 14px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    }
    header {
      width: min(100%, 520px);
      box-sizing: border-box;
      padding: 10px 12px 0;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
    }
    .controls {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
    button {
      border: 0;
      border-radius: 6px;
      padding: 8px 10px;
      background: #374151;
      color: #fff;
      cursor: pointer;
    }
    button:hover { background: #4b5563; }
    #screen {
      width: min(96vw, 420px);
      max-height: calc(100vh - 74px);
      object-fit: contain;
      background: #000;
      border: 1px solid #374151;
      box-shadow: 0 18px 50px rgba(0, 0, 0, 0.45);
      cursor: crosshair;
      user-select: none;
      touch-action: none;
    }
    #status { color: #9ca3af; }
  </style>
</head>
<body>
  <header>
    <div>
      <strong>Android Emulator Mirror</strong>
      <div id="status">connected to DEVICE</div>
    </div>
    <div class="controls">
      <button onclick="key(4)">Back</button>
      <button onclick="key(3)">Home</button>
      <button onclick="refresh()">Refresh</button>
    </div>
  </header>
  <img id="screen" alt="Android screen" draggable="false">
  <script>
    const deviceWidth = DEVICE_WIDTH;
    const deviceHeight = DEVICE_HEIGHT;
    const img = document.getElementById('screen');
    const status = document.getElementById('status');

    function refresh() {
      img.src = `/screen.png?t=${Date.now()}`;
    }

    async function key(code) {
      status.textContent = `key ${code}`;
      await fetch(`/key?code=${code}`, {method: 'POST'});
      setTimeout(refresh, 250);
    }

    async function tap(clientX, clientY) {
      const rect = img.getBoundingClientRect();
      const x = Math.round((clientX - rect.left) * deviceWidth / rect.width);
      const y = Math.round((clientY - rect.top) * deviceHeight / rect.height);
      status.textContent = `tap ${x}, ${y}`;
      await fetch(`/tap?x=${x}&y=${y}`, {method: 'POST'});
      setTimeout(refresh, 250);
    }

    img.addEventListener('click', (event) => tap(event.clientX, event.clientY));
    img.addEventListener('touchend', (event) => {
      const touch = event.changedTouches[0];
      if (touch) tap(touch.clientX, touch.clientY);
      event.preventDefault();
    }, {passive: false});

    img.addEventListener('load', () => {
      status.textContent = `connected to DEVICE`;
    });
    img.addEventListener('error', () => {
      status.textContent = 'waiting for screenshot...';
    });

    refresh();
    setInterval(refresh, 1200);
  </script>
</body>
</html>
"""


class MirrorServer(ThreadingHTTPServer):
    def __init__(self, server_address, handler, device, width, height):
        super().__init__(server_address, handler)
        self.device = device
        self.width = width
        self.height = height
        self.last_png = None
        self.last_png_time = 0.0


class Handler(BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):
        return

    def do_GET(self):
        parsed = urlparse(self.path)
        if parsed.path == "/":
            self._send_html()
        elif parsed.path == "/screen.png":
            self._send_screen()
        else:
            self.send_error(HTTPStatus.NOT_FOUND)

    def do_POST(self):
        parsed = urlparse(self.path)
        params = parse_qs(parsed.query)
        if parsed.path == "/tap":
            self._tap(params)
        elif parsed.path == "/key":
            self._key(params)
        else:
            self.send_error(HTTPStatus.NOT_FOUND)

    def _adb(self, *args, timeout=5):
        return subprocess.run(
            ["adb", "-s", self.server.device, *args],
            check=True,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            timeout=timeout,
        )

    def _send_html(self):
        body = (
            HTML.replace("DEVICE", html.escape(self.server.device))
            .replace("DEVICE_WIDTH", str(self.server.width))
            .replace("DEVICE_HEIGHT", str(self.server.height))
        ).encode("utf-8")
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _send_screen(self):
        now = time.time()
        png = None
        if self.server.last_png and now - self.server.last_png_time < 0.45:
            png = self.server.last_png
        else:
            try:
                result = self._adb("exec-out", "screencap", "-p", timeout=4)
                if result.stdout.startswith(b"\x89PNG"):
                    png = result.stdout
                    self.server.last_png = png
                    self.server.last_png_time = now
            except Exception:
                png = self.server.last_png

        if not png:
            self.send_error(HTTPStatus.SERVICE_UNAVAILABLE, "No screenshot yet")
            return

        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", "image/png")
        self.send_header("Content-Length", str(len(png)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(png)

    def _tap(self, params):
        x = int(params.get("x", ["0"])[0])
        y = int(params.get("y", ["0"])[0])
        subprocess.Popen(["adb", "-s", self.server.device, "shell", "input", "tap", str(x), str(y)])
        self.send_response(HTTPStatus.NO_CONTENT)
        self.end_headers()

    def _key(self, params):
        code = int(params.get("code", ["4"])[0])
        subprocess.Popen(["adb", "-s", self.server.device, "shell", "input", "keyevent", str(code)])
        self.send_response(HTTPStatus.NO_CONTENT)
        self.end_headers()


def device_size(device):
    try:
        result = subprocess.run(
            ["adb", "-s", device, "shell", "wm", "size"],
            check=True,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            timeout=5,
        )
        text = result.stdout.strip()
        size = text.split(":")[-1].strip()
        width, height = size.split("x", 1)
        return int(width), int(height)
    except Exception:
        return 1080, 2400


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--device", default="emulator-5554")
    parser.add_argument("--host", default="0.0.0.0")
    parser.add_argument("--port", default=8765, type=int)
    args = parser.parse_args()

    width, height = device_size(args.device)
    server = MirrorServer((args.host, args.port), Handler, args.device, width, height)
    print(f"Mirror: http://127.0.0.1:{args.port} ({args.device}, {width}x{height})", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
