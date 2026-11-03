import csv
import hashlib
import json
import os
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parent.parent
BASE = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams"

# ESPN team ids stay the same when the team abbreviation changes.
DIVISIONS = [
    ("East", "Atlantic", [2, 17, 18, 20, 28]),
    ("East", "Central", [4, 5, 8, 11, 15]),
    ("East", "Southeast", [1, 14, 19, 27, 30]),
    ("West", "Northwest", [7, 16, 21, 22, 26]),
    ("West", "Pacific", [9, 12, 13, 23, 24]),
    ("West", "Southwest", [3, 6, 10, 25, 29])
]


def get_json(url):
    request = Request(url, headers=dict(Accept="application/json"))
    with urlopen(request, timeout=25) as response:
        return json.load(response)


def number(value):
    try:
        return int(value)
    except (ValueError, TypeError):
        return None


def safe_image(value):
    return value if isinstance(value, str) and value.startswith("https://a.espncdn.com/") else ""


def team_roster(team):
    data = get_json(BASE + "/" + team["id"] + "/roster")
    athletes = data.get("athletes", [])
    if not isinstance(athletes, list) or len(athletes) < 5:
        raise ValueError("Roster missing for " + team["displayName"])
    conference, division = next((conf, div) for conf, div, ids in DIVISIONS if int(team["id"]) in ids)
    players = []
    for athlete in athletes:
        if not athlete.get("id") or not athlete.get("displayName"):
            continue
        position = athlete.get("position", dict()).get("abbreviation", "")
        position = position.replace("PG", "G").replace("SG", "G").replace("SF", "F").replace("PF", "F")
        height = number(athlete.get("height"))
        if position not in ["G", "F", "C", "G-F", "F-G", "F-C", "C-F"] or not height or not 60 <= height <= 100:
            continue
        jersey = number(athlete.get("jersey"))
        player = dict(
            id=str(athlete["id"]), name=athlete["displayName"],
            team=team["abbreviation"], teamId=str(team["id"]), teamName=team["displayName"],
            conference=conference, division=division, position=position,
            height=height, number=jersey, jersey=athlete.get("jersey", "—"),
            age=number(athlete.get("age")), experience=number(athlete.get("experience", dict()).get("years")),
            country=athlete.get("birthPlace", dict()).get("country") or None,
            college=athlete.get("college", dict()).get("name") or "Not listed",
            photo=safe_image(athlete.get("headshot", dict()).get("href", "")),
            logo=safe_image((team.get("logos") or [dict()])[0].get("href", ""))
        )
        players.append(player)
    return players, data.get("season", dict()).get("displayName", "Current roster")


def fetch_rosters():
    data = get_json(BASE + "?limit=100")
    teams = [item["team"] for item in data["sports"][0]["leagues"][0]["teams"] if not item["team"].get("isAllStar")]
    if len(teams) != 30:
        raise ValueError("Expected 30 NBA teams. Keeping the saved roster.")
    # Any failed team keeps the old snapshot intact.
    with ThreadPoolExecutor(max_workers=5) as executor:
        rosters = list(executor.map(team_roster, teams))
    players = dict()
    duplicates = []
    for roster, season in rosters:
        for player in roster:
            if player["id"] in players:
                duplicates.append(player["id"])
            players[player["id"]] = player
    ordered = sorted(players.values(), key=lambda player: player["name"].casefold())
    if len(ordered) < 350 or len(set(player["teamId"] for player in ordered)) != 30:
        raise ValueError("Incomplete roster response. Keeping the saved roster.")
    version = hashlib.sha256(json.dumps(ordered, sort_keys=True).encode()).hexdigest()[:12]
    return dict(players=ordered, fetchedAt=datetime.now(timezone.utc).isoformat(),
                season=rosters[0][1], source="ESPN team roster API", version=version,
                teams=30, duplicatesRemoved=len(duplicates))


def write_snapshot(snapshot, daily=False):
    path = ROOT / "data/roster.json"
    temporary = path.with_suffix(".tmp")
    temporary.write_text(json.dumps(snapshot, indent=4, ensure_ascii=False), encoding="utf-8")
    os.replace(temporary, path)
    # Updating live data never replaces the daily game shipped with the project.
    if daily:
        text = "// Saved API roster. The daily game uses this fixed pool.\nconst BUNDLED_ROSTER =\n"
        (ROOT / "players.js").write_text(text + json.dumps(snapshot, indent=4, ensure_ascii=False) + ";\n", encoding="utf-8")
        with (ROOT / "data/players.csv").open("w", newline="", encoding="utf-8") as file:
            writer = csv.writer(file)
            writer.writerow(["name", "team", "conference", "division", "position", "height", "number"])
            for player in snapshot["players"]:
                if player["number"] is not None:
                    writer.writerow([player[key] for key in ["name", "team", "conference", "division", "position", "height", "number"]])


if __name__ == "__main__":
    import sys
    snapshot = fetch_rosters()
    write_snapshot(snapshot, daily="--bundle" in sys.argv)
    print("Saved", len(snapshot["players"]), "players from", snapshot["teams"], "teams.")
    print("Season:", snapshot["season"], "Fetched:", snapshot["fetchedAt"])
