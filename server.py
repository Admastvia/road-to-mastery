#!/usr/bin/env python3
"""Serve the Road to Mastery app and proxy official hiscores plus Wise Old Man."""

from __future__ import annotations

import json
import shutil
import subprocess
import sys
import urllib.error
import urllib.parse
import urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
HOST = "127.0.0.1"
PORT = 8765
HISCORES = "https://secure.runescape.com/m=hiscore_oldschool/index_lite.json"
WOM = "https://api.wiseoldman.net/v2/players"
USER_AGENT = "OSRS-Road-to-Mastery/1.0 (https://github.com/Admastvia/road-to-mastery)"
DATA_FILES = (
    "quests.json",
    "routes.json",
    "money.json",
    "training.json",
    "item-reqs.json",
    "goals.json",
    "meta.json",
)
REFRESH_SCRIPTS = ("scripts/build_data.py", "scripts/build_goals.py")


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/api/hiscores":
            self._hiscores(parsed)
            return
        super().do_GET()

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/api/wom-update":
            self._wom_update(parsed)
            return
        if parsed.path == "/api/refresh-data":
            self._refresh_data()
            return
        self._json(404, {"error": "Not found."})

    def _player(self, parsed):
        query = urllib.parse.parse_qs(parsed.query)
        return (query.get("player") or [""])[0].strip()

    def _hiscores(self, parsed):
        player = self._player(parsed)
        if not player:
            self._json(400, {"error": "Enter a character name."})
            return

        url = HISCORES + "?" + urllib.parse.urlencode({"player": player})
        request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
        try:
            with urllib.request.urlopen(request, timeout=12) as response:
                payload = json.loads(response.read().decode("utf-8"))
        except urllib.error.HTTPError as exc:
            if exc.code == 404:
                self._json(404, {"error": "No hiscores found for that name."})
                return
            self._json(502, {"error": "Hiscores lookup failed. Try again in a moment."})
            return
        except Exception:
            self._json(502, {"error": "Could not reach the hiscores."})
            return

        self._json(200, payload)

    def _wom_update(self, parsed):
        player = self._player(parsed)
        if not player:
            self._json(400, {"error": "Enter a character name."})
            return
        url = WOM + "/" + urllib.parse.quote(player)
        request = urllib.request.Request(
            url,
            data=b"{}",
            method="POST",
            headers={"User-Agent": USER_AGENT, "Content-Type": "application/json"},
        )
        try:
            with urllib.request.urlopen(request, timeout=20) as response:
                payload = json.loads(response.read().decode("utf-8"))
        except urllib.error.HTTPError as exc:
            self._json(exc.code, {"error": "Wise Old Man could not update that player."})
            return
        except Exception:
            self._json(502, {"error": "Could not reach Wise Old Man."})
            return
        self._json(200, payload)

    def _refresh_data(self):
        data_dir = ROOT / "data"
        backup_dir = data_dir / ".refresh-backup"
        try:
            if backup_dir.exists():
                shutil.rmtree(backup_dir)
            backup_dir.mkdir()
            for name in DATA_FILES:
                source = data_dir / name
                if source.exists():
                    shutil.copy2(source, backup_dir / name)
            for script in REFRESH_SCRIPTS:
                result = subprocess.run(
                    [sys.executable, str(ROOT / script)],
                    cwd=ROOT,
                    capture_output=True,
                    text=True,
                    timeout=180,
                )
                if result.returncode != 0:
                    detail = (result.stderr or result.stdout or "Wiki refresh failed.").strip().splitlines()
                    raise RuntimeError(detail[-1] if detail else "Wiki refresh failed.")
            counts = {}
            for name in DATA_FILES:
                payload = json.loads((data_dir / name).read_text())
                if isinstance(payload, list):
                    counts[name] = len(payload)
                elif isinstance(payload, dict) and "categories" in payload:
                    counts[name] = sum(len(category.get("items") or []) for category in payload["categories"])
                elif isinstance(payload, dict) and "members" in payload:
                    counts[name] = len(payload.get("members") or [])
                else:
                    counts[name] = len(payload)
        except Exception as exc:
            if backup_dir.exists():
                for name in DATA_FILES:
                    saved = backup_dir / name
                    if saved.exists():
                        shutil.copy2(saved, data_dir / name)
            self._json(502, {"error": str(exc) or "Wiki refresh failed."})
            return
        finally:
            if backup_dir.exists():
                shutil.rmtree(backup_dir, ignore_errors=True)
        self._json(200, {"ok": True, "counts": counts})

    def _json(self, status, payload):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, format, *args):
        print("[%s] %s" % (self.log_date_time_string(), format % args))


def main():
    server = ThreadingHTTPServer((HOST, PORT), Handler)
    print(f"OSRS Road to Mastery running at http://{HOST}:{PORT}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped.")
        server.server_close()


if __name__ == "__main__":
    main()
