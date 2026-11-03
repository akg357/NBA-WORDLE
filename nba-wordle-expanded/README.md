# NBA Wordle — expanded version

An NBA player guessing game with ESPN roster data, nine comparison clues, and a player browser.

## Run the full version

1. Extract the ZIP.
2. Open a terminal inside the extracted `nba-wordle-expanded` folder.
3. Run:

```
python3 server.py
```

On Windows, use `py server.py` if needed.

4. Open http://localhost:8000 in your browser.
5. Click **Refresh roster** to request the latest roster data from ESPN.

Python 3.10 or later is recommended. No pip packages, npm install, account, or API key is needed. Stop the server with Ctrl+C. If port 8000 is busy, use `python3 server.py --port 8001` and open that port instead.

You can also double-click `index.html`. The game and player browser work with the included snapshot, but the API refresh button needs the Python server. Player photos load from ESPN and need internet.

## What's included

- 521 downloaded players across all 30 teams, retrieved November 3, 2026.
- 499 possible answers in the bundled snapshot. Players missing jersey, country, or other required clues remain searchable and browsable, but aren't chosen as answers.
- Daily mode: eight guesses and one player per UTC date.
- Practice mode: 6, 8, or 10 guesses, with conference and position filters.
- Nine clues: team, conference, division, position, height, age, jersey, experience, and country.
- Search suggestions with player photos; keyboard navigation works with arrows and Enter.
- Hints after guesses 2, 4, and 6. Hard mode disables hints and the possible-player count.
- Optional possible-player count. It counts players consistent with the comparison clues, not the extra hint text.
- Daily statistics, current streak, and a guess distribution.
- Searchable player browser with team/position filters, player details, and ESPN profile links.
- Spoiler-free result grids. Hints and possible-player count mark a result as assisted.
- Local progress saving for daily games. Practice survives switching modes, but not a full reload.

## The data flow

The Python server calls ESPN's public team list and roster endpoints:

```
https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams?limit=100
https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams/{team_id}/roster
```

These are public website endpoints, not a contracted developer service. They worked for the included download, but ESPN can change or restrict them. The game keeps its saved data if a request fails. It fetches five teams at a time and only saves a complete 30-team response. The refresh button waits up to three minutes and limits repeated refresh requests.

- `GET /api/roster` reads the last saved roster.
- `POST /api/refresh` downloads and validates all 30 rosters before replacing that file.
- `data/roster.json` supplies the player browser and new practice games.
- `players.js` is the bundled daily snapshot and offline fallback.

Daily games deliberately use the same bundled snapshot for everybody on this project version. An API refresh never changes a daily answer or an ongoing practice round. A new practice round uses the refreshed roster. The date shown above the game tells you which roster the round uses.

To refresh from the terminal:

```
python3 tools/fetch_rosters.py
```

To deliberately publish a new daily pool too:

```
python3 tools/fetch_rosters.py --bundle
```

This changes the snapshot version and starts a separate daily save/stat history. Share the same bundled version with friends if you want matching daily puzzles. `tools/build_data.py` can rebuild `players.js` from an existing reviewed `data/roster.json` snapshot.

## File guide

- `index.html`: page structure, forms, clue table, and player dialog.
- `style.css`: styling and smaller-screen layouts.
- `logic.js`: comparisons, daily choice, answer eligibility, and candidate counting.
- `app.js`: game state, suggestions, hints, stats, roster browser, and API requests.
- `players.js`: included roster so opening the HTML file still works.
- `server.py`: local server and API refresh routes.
- `tools/fetch_rosters.py`: gets and cleans ESPN roster data.
- `data/roster.json`: saved API snapshot.
- `data/players.csv`: export for the optional C tool; generated with `--bundle`.
- `tools/compare.c`: separate command-line comparison utility.
- `tests/game.test.cjs`: game/state checks using Node's built-in modules.
- `tests/test_server.py`: server refresh/error-handling checks using Python's standard library.

The browser runs HTML, CSS, and JavaScript. Python does real API fetching and serving. C is a separate utility, not the website backend.

## Optional C tool

```
gcc -std=c11 -Wall -Wextra tools/compare.c -o compare
./compare data/players.csv "Stephen Curry" "LeBron James"
```

It compares team, conference, division, position, height, and jersey. The newer age/experience/country clues are handled by JavaScript. Names must match the CSV exactly. On Windows compile/run `compare.exe`.

## Checks

```
node tests/game.test.cjs
python3 -m unittest discover -s tests -p 'test_*.py'
```

## Data notes and limits

Positions are simplified to G, F, C, or combinations. Country uses ESPN's birthplace country field, not a claim about citizenship. Experience is the value ESPN supplies and can include the current season. Jersey 0 and 00 compare numerically as equal. Missing values display a question mark. Players can be injured or inactive while still listed on a roster. This is not a historical-player database or a live game statistics service.

The site uses localStorage, not user accounts. Clearing browser data resets daily records. The code and daily answer are visible in browser source, so it isn't cheat-proof. The included Python server is for local use; use a proper production backend if you later deploy the refresh feature publicly. GitHub Pages can host the static game but cannot run Python or refresh the API itself.

Independent fan project. Not affiliated with or endorsed by NBA or ESPN. Player images and data belong to their respective owners.

## Verification for this ZIP

Game/state checks and six server tests passed. Browser checks covered search suggestions, a submitted guess, all nine clues, the roster browser, player details, and loaded photos. Direct API downloads and a live call through the refresh handler succeeded (HTTP 200, 521 players). The managed preview server could not complete its external refresh request; the page kept its saved roster and displayed the error correctly.
