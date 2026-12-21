from pathlib import Path
from flask import Flask, abort, send_from_directory

ROOT = Path(__file__).resolve().parent
PAGES = ["index.html", "style.css", "logic.js", "app.js", "players.js"]
app = Flask(__name__, static_folder=None)


@app.get("/")
def home():
    return send_from_directory(ROOT, "index.html")


# Only the browser files are public, not the Python code.
@app.get("/<filename>")
def page(filename):
    if filename not in PAGES:
        abort(404)
    return send_from_directory(ROOT, filename)


@app.get("/health")
def health():
    return {"status": "ok"}


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=8000)
