# NBA Wordle

Guess the mystery NBA player in 8 tries. Each guess shows how that player's team, conference, position, height, age, and jersey number compare to the answer. There is a new player every day, and you can keep playing with random players after that.

**[Play it live](https://aronsnbawordle-g8bvejh9ergbcvbx.canadacentral-01.azurewebsites.net)**

Built with JavaScript, HTML, CSS, and Python (Flask), and hosted on Azure App Service.

## Run it

```bash
pip install -r requirements.txt
python3 app.py
```

Then open http://localhost:8000.

## Files

- `index.html`, `style.css`: the page
- `logic.js`: clue rules and the daily pick
- `app.js`: search, guesses, and results
- `players.js`: player list from ESPN, saved November 3, 2026
- `app.py`, `startup.sh`: Flask server and Azure startup command
- `tools/fetch_rosters.py`: rebuilds `players.js` with current rosters

## Tests

```bash
node tests/logic.test.cjs
python3 -m unittest discover -s tests
```

Fan project, not affiliated with the NBA or ESPN.
