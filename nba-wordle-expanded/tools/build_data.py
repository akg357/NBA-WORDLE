import json
from pathlib import Path

# Rebuild the bundled daily pool from a reviewed API snapshot.
root = Path(__file__).resolve().parent.parent
snapshot = json.loads((root / "data/roster.json").read_text(encoding="utf-8"))
if len(snapshot["players"]) < 350 or snapshot["teams"] != 30:
    raise ValueError("Expected a complete 30-team roster snapshot")
text = "// Saved API roster. The daily game uses this fixed pool.\nconst BUNDLED_ROSTER =\n"
(root / "players.js").write_text(text + json.dumps(snapshot, indent=4, ensure_ascii=False) + ";\n", encoding="utf-8")
print("Rebuilt bundled roster. Its version is", snapshot["version"])
