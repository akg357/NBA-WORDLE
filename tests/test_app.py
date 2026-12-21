import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from app import app


class AppTests(unittest.TestCase):
    def test_public_and_private_files(self):
        client = app.test_client()
        for url in ["/", "/index.html", "/app.js", "/logic.js", "/players.js", "/style.css", "/health"]:
            with client.get(url) as response:
                self.assertEqual(response.status_code, 200)
        for url in ["/app.py", "/requirements.txt", "/tools/fetch_rosters.py"]:
            self.assertEqual(client.get(url).status_code, 404)


if __name__ == "__main__":
    unittest.main()
