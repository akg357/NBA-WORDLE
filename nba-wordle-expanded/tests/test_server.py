import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import server
from tools import fetch_rosters


# Exercise the request handler without needing a browser or a network port.
class Request:
    path = "/api/refresh"
    headers = dict(Host="localhost:8000", Origin="http://localhost:8000")

    def send_json(self, status, data):
        self.status = status
        self.data = data


class ServerTests(unittest.TestCase):
    def setUp(self):
        server.last_refresh = 0
        self.request = Request()

    def test_success(self):
        snapshot = dict(players=[1], teams=30)
        with patch.object(server, "fetch_rosters", return_value=snapshot), patch.object(server, "write_snapshot") as save:
            server.Handler.do_POST(self.request)
        self.assertEqual(self.request.status, 200)
        self.assertEqual(self.request.data, snapshot)
        save.assert_called_once_with(snapshot)

    def test_failure_keeps_snapshot(self):
        with patch.object(server, "fetch_rosters", side_effect=TimeoutError("test timeout")), patch.object(server, "write_snapshot") as save:
            server.Handler.do_POST(self.request)
        self.assertEqual(self.request.status, 502)
        save.assert_not_called()
        self.assertFalse(server.refresh_lock.locked())

    def test_other_origin_rejected(self):
        self.request.headers = dict(Host="localhost:8000", Origin="https://example.com")
        with patch.object(server, "fetch_rosters") as fetch:
            server.Handler.do_POST(self.request)
        self.assertEqual(self.request.status, 403)
        fetch.assert_not_called()

    def test_refresh_lock(self):
        server.refresh_lock.acquire()
        try:
            server.Handler.do_POST(self.request)
            self.assertEqual(self.request.status, 409)
        finally:
            server.refresh_lock.release()

    def test_saved_roster_route(self):
        self.request.path = "/api/roster"
        server.Handler.do_GET(self.request)
        self.assertEqual(self.request.status, 200)
        self.assertGreater(len(self.request.data["players"]), 350)
        self.assertEqual(self.request.data["teams"], 30)

    def test_atomic_save_does_not_change_daily_bundle(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "data").mkdir()
            (root / "players.js").write_text("unchanged", encoding="utf-8")
            with patch.object(fetch_rosters, "ROOT", root):
                fetch_rosters.write_snapshot(dict(players=[], teams=30))
            self.assertEqual((root / "players.js").read_text(), "unchanged")
            self.assertEqual(json.loads((root / "data/roster.json").read_text())["teams"], 30)


if __name__ == "__main__":
    unittest.main()
