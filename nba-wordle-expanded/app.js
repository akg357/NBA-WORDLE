const $ = id => document.getElementById(id);
let roster = BUNDLED_ROSTER;
let mode = "daily";
let day = new Date().toISOString().slice(0, 10);
let round;
let practiceRound = null;
let matches = [];
let selected = -1;
let rosterLimit = 36;
let storageOk = true;
const storagePrefix = "nba-wordle-v2-" + BUNDLED_ROSTER.version;

function readSaved(key, fallback)
{
    try
    {
        return JSON.parse(localStorage.getItem(key)) || fallback;
    }
    catch (error)
    {
        return fallback;
    }
}

function save(key, value)
{
    try
    {
        localStorage.setItem(key, JSON.stringify(value));
    }
    catch (error)
    {
        storageOk = false;
    }
}

function createRound(players, pool, answer, limit, date)
{
    return (
    {
        players: players, pool: pool, answer: answer, limit: limit, date: date,
        guesses: [], hints: 0, assisted: false, gaveUp: false
    });
}

function dailyRound()
{
    const pool = eligiblePlayers(BUNDLED_ROSTER.players);
    const result = createRound(BUNDLED_ROSTER.players, pool, pool[dailyIndex(day, pool.length)], 8, BUNDLED_ROSTER.fetchedAt);
    const saved = readSaved(storagePrefix + "-" + day, null);
    if (saved && Array.isArray(saved.guesses))
    {
        for (const id of saved.guesses)
        {
            if (result.players.some(player => player.id === id) && !result.guesses.includes(id))
            {
                result.guesses.push(id);
            }
            if (finished(result))
            {
                break;
            }
        }
        result.hints = Math.max(0, Math.min(3, Number(saved.hints) || 0));
        result.assisted = Boolean(saved.assisted || result.hints);
        result.gaveUp = Boolean(saved.gaveUp);
    }
    return result;
}

function saveRound()
{
    if (mode === "daily")
    {
        save(storagePrefix + "-" + day,
        {
            guesses: round.guesses, hints: round.hints, assisted: round.assisted, gaveUp: round.gaveUp
        });
    }
}

function photo(player, className = "avatar")
{
    const image = document.createElement("img");
    image.className = className;
    image.alt = "";
    image.loading = "lazy";
    if (player.photo && player.photo.startsWith("https://a.espncdn.com/"))
    {
        image.src = player.photo;
    }
    image.addEventListener("error", () =>
    {
        image.hidden = true;
    });
    return image;
}

function textElement(tag, text, className = "")
{
    const element = document.createElement(tag);
    element.textContent = text;
    element.className = className;
    return element;
}

function showProfile(player)
{
    const area = $("player-detail");
    area.replaceChildren(photo(player, "profile-photo"), textElement("p", player.teamName, "eyebrow"), textElement("h2", player.name));
    const grid = document.createElement("dl");
    const details = [
        ["Position", player.position], ["Height", formatValue(player, "height")],
        ["Age", formatValue(player, "age")], ["Jersey", formatValue(player, "number")],
        ["Experience", formatValue(player, "experience") + " years"], ["Country", player.country || "Not listed"],
        ["College", player.college], ["Division", player.division]
    ];
    for (const [label, value] of details)
    {
        const group = document.createElement("div");
        group.append(textElement("dt", label), textElement("dd", value));
        grid.append(group);
    }
    area.append(grid);
    const link = document.createElement("a");
    link.href = "https://www.espn.com/nba/player/_/id/" + encodeURIComponent(player.id);
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "View stats on ESPN ↗";
    area.append(link);
    $("player-dialog").showModal();
}

function closeSuggestions()
{
    $("suggestions").hidden = true;
    $("player-input").setAttribute("aria-expanded", "false");
    $("player-input").removeAttribute("aria-activedescendant");
    selected = -1;
}

function choosePlayer(player)
{
    $("player-input").value = player.name;
    closeSuggestions();
    $("player-input").focus();
}

function updateSuggestions()
{
    const query = normalizeName($("player-input").value);
    matches = round.players.filter(player => !round.guesses.includes(player.id) && normalizeName(player.name).includes(query)).slice(0, 12);
    const list = $("suggestions");
    list.replaceChildren();
    selected = -1;
    $("player-input").removeAttribute("aria-activedescendant");
    if (!query || finished(round))
    {
        closeSuggestions();
        return;
    }
    for (const [index, player] of matches.entries())
    {
        const option = document.createElement("div");
        option.id = "suggestion-" + index;
        option.setAttribute("role", "option");
        option.setAttribute("aria-selected", "false");
        option.className = "suggestion";
        const info = document.createElement("div");
        info.append(textElement("strong", player.name), textElement("small", player.team + " · " + player.position));
        option.append(photo(player), info);
        option.addEventListener("mousedown", event => event.preventDefault());
        option.addEventListener("click", () => choosePlayer(player));
        list.append(option);
    }
    if (!matches.length)
    {
        list.append(textElement("p", "No matching players. Try a different name."));
    }
    list.hidden = false;
    $("player-input").setAttribute("aria-expanded", "true");
}

function updateStats()
{
    let record = readSaved(storagePrefix + "-record", []);
    if (!Array.isArray(record))
    {
        record = [];
    }
    record = record.filter(item => item && /^\d{4}-\d{2}-\d{2}$/.test(item.day) && typeof item.won === "boolean");
    if (mode === "daily" && finished(round) && !record.some(item => item.day === day))
    {
        record.push(
        {
            day: day, won: round.guesses.includes(round.answer.id), guesses: round.guesses.length, assisted: round.assisted
        });
        save(storagePrefix + "-record", record);
    }
    const wins = record.filter(item => item.won);
    $("played").textContent = record.length;
    $("won").textContent = wins.length;
    $("rate").textContent = (record.length ? Math.round(wins.length / record.length * 100) : 0) + "%";
    let cursor = new Date(day + "T00:00:00Z");
    if (!record.some(item => item.day === day))
    {
        cursor.setUTCDate(cursor.getUTCDate() - 1);
    }
    let streak = 0;
    while (record.some(item => item.day === cursor.toISOString().slice(0, 10) && item.won))
    {
        streak++;
        cursor.setUTCDate(cursor.getUTCDate() - 1);
    }
    $("streak").textContent = streak;
    const distribution = $("distribution");
    distribution.replaceChildren();
    const counts = Array.from(
    {
        length: 8
    }, (_, index) => wins.filter(item => item.guesses === index + 1).length);
    const max = Math.max(1, ...counts);
    counts.forEach((count, index) =>
    {
        const row = textElement("div", "", "hist-row");
        const bar = textElement("span", count, "hist-bar");
        bar.style.width = Math.max(7, count / max * 88) + "%";
        row.append(textElement("span", index + 1), bar);
        distribution.append(row);
    });
}

function render()
{
    closeSuggestions();
    const body = $("guesses");
    body.replaceChildren();
    for (const id of round.guesses)
    {
        const player = round.players.find(item => item.id === id);
        const row = document.createElement("tr");
        const cell = document.createElement("td");
        const button = textElement("button", "", "player-link");
        button.append(photo(player), textElement("span", player.name));
        button.addEventListener("click", () => showProfile(player));
        cell.append(button);
        row.append(cell);
        for (const field of FIELDS)
        {
            const clue = compareValue(player, round.answer, field);
            const value = formatValue(player, field);
            const clueCell = textElement("td", value + " " + clue.mark, clue.status);
            clueCell.title = field + ": " + clue.status + (clue.mark === "↑" ? ", answer is higher" : clue.mark === "↓" ? ", answer is lower" : "");
            row.append(clueCell);
        }
        body.append(row);
    }
    const done = finished(round);
    $("empty").hidden = round.guesses.length > 0;
    $("player-input").disabled = done;
    $("guess-button").disabled = done;
    $("count").textContent = round.guesses.length + " / " + round.limit + " guesses";
    $("round-title").textContent = mode === "daily" ? "Today's mystery player" : "Practice court";
    $("round-meta").textContent = round.pool.length + " possible answers · roster " + round.date.slice(0, 10);
    $("date").textContent = mode === "daily" ? day + " · UTC" : "Play as much as you want";
    $("practice-settings").hidden = mode !== "practice";
    $("share").hidden = !done;
    $("next-round").hidden = mode !== "practice" || !done;
    $("give-up").disabled = done;
    $("hint").disabled = done || round.limit === 6 || round.hints >= 3 || round.guesses.length < (round.hints + 1) * 2;
    $("hint").textContent = "Hint " + Math.min(3, round.hints + 1) + "/3";
    $("candidate-toggle").disabled = round.limit === 6 || done;
    $("candidate-toggle").checked = round.assisted && $("candidate-toggle").checked && round.limit !== 6;
    $("candidate-count").hidden = !$("candidate-toggle").checked;
    if ($("candidate-toggle").checked)
    {
        $("candidate-count").textContent = possiblePlayers(round).length + " players fit your clues";
    }
    const hints = ["Conference: " + round.answer.conference, "Position: " + round.answer.position, "Team: " + round.answer.teamName];
    $("hints").textContent = hints.slice(0, round.hints).join(" · ");
    $("answer-card").hidden = !done;
    if (done)
    {
        const won = round.guesses.includes(round.answer.id);
        $("message").textContent = won ? "Buckets! You got it in " + round.guesses.length + "." : "The player was " + round.answer.name + ". Try another round.";
        const info = document.createElement("div");
        info.append(textElement("p", won ? "THAT'S YOUR PLAYER" : "TODAY'S REVEAL", "eyebrow"), textElement("h2", round.answer.name), textElement("p", round.answer.teamName + " · " + round.answer.position + " · #" + round.answer.jersey));
        const button = textElement("button", "Player details ↗");
        button.addEventListener("click", () => showProfile(round.answer));
        info.append(button);
        $("answer-card").replaceChildren(photo(round.answer, "reveal-photo"), info);
    }
    else
    {
        $("message").textContent = round.guesses.length ? "Follow the clues. Your next shot is waiting." : "Start with anyone you know. Every guess gives you nine clues.";
    }
    for (const name of ["daily", "practice"])
    {
        $(name).classList.toggle("active", mode === name);
        $(name).setAttribute("aria-pressed", mode === name);
    }
    updateStats();
    if (!storageOk)
    {
        $("message").textContent += " Storage is unavailable, so progress won't be saved.";
    }
}

function startPractice()
{
    const pool = eligiblePlayers(roster.players).filter(player =>
    {
        return (!$("practice-conference").value || player.conference === $("practice-conference").value) &&
            (!$("practice-position").value || player.position.includes($("practice-position").value));
    });
    if (!pool.length)
    {
        $("message").textContent = "No players match those filters. Choose a broader pool.";
        return;
    }
    const choices = pool.filter(player => !round || player.id !== round.answer.id);
    const available = choices.length ? choices : pool;
    mode = "practice";
    round = createRound(roster.players, pool, available[Math.floor(Math.random() * available.length)], Number($("difficulty").value), roster.fetchedAt);
    practiceRound = round;
    $("player-input").value = "";
    $("share-text").hidden = true;
    $("candidate-toggle").checked = false;
    render();
}

function checkDate()
{
    const today = new Date().toISOString().slice(0, 10);
    if (today !== day)
    {
        day = today;
        if (mode === "daily")
        {
            round = dailyRound();
            $("player-input").value = "";
            $("share-text").hidden = true;
            $("candidate-toggle").checked = false;
            render();
            $("message").textContent = "A new daily player is ready.";
            return true;
        }
    }
    return false;
}

function submitGuess(event)
{
    event.preventDefault();
    if (checkDate() || finished(round))
    {
        return;
    }
    const player = round.players.find(item => normalizeName(item.name) === normalizeName($("player-input").value));
    if (!player)
    {
        $("message").textContent = "Choose a full player name from the suggestions.";
        return;
    }
    if (round.guesses.includes(player.id))
    {
        $("message").textContent = "You already guessed " + player.name + ".";
        return;
    }
    round.guesses.push(player.id);
    saveRound();
    $("player-input").value = "";
    render();
}

function renderRoster()
{
    const query = normalizeName($("roster-search").value);
    const filtered = roster.players.filter(player =>
    {
        return normalizeName(player.name + player.teamName + (player.country || "")).includes(query) &&
            (!$("roster-team").value || player.teamId === $("roster-team").value) &&
            (!$("roster-position").value || player.position.includes($("roster-position").value));
    });
    $("roster-count").textContent = filtered.length + " players";
    const grid = $("roster-grid");
    grid.replaceChildren();
    for (const player of filtered.slice(0, rosterLimit))
    {
        const card = textElement("button", "", "roster-card");
        card.append(photo(player, "card-photo"), textElement("small", player.team + " · " + player.position + " · #" + player.jersey), textElement("strong", player.name), textElement("span", formatValue(player, "height") + " · Age " + formatValue(player, "age")));
        card.addEventListener("click", () => showProfile(player));
        grid.append(card);
    }
    if (!filtered.length)
    {
        grid.append(textElement("p", "No players match these filters."));
    }
    $("load-more").hidden = filtered.length <= rosterLimit;
}

function applyRoster(snapshot)
{
    if (!snapshot || !Array.isArray(snapshot.players) || snapshot.players.length < 350 || typeof snapshot.fetchedAt !== "string")
    {
        throw new Error("The roster response was incomplete. Keeping the saved roster.");
    }
    roster = snapshot;
    $("pool-size").textContent = roster.players.length;
    $("season").textContent = roster.season + " · " + roster.teams + " teams";
    $("data-status").textContent = roster.source + " · downloaded " + new Date(roster.fetchedAt).toLocaleString();
    const selectedTeam = $("roster-team").value;
    $("roster-team").replaceChildren();
    const all = textElement("option", "All teams");
    all.value = "";
    $("roster-team").append(all);
    const teams = new Map(roster.players.map(player => [player.teamId, player.teamName]));
    for (const [id, name] of [...teams].sort((a, b) => a[1].localeCompare(b[1])))
    {
        const option = textElement("option", name);
        option.value = id;
        $("roster-team").append(option);
    }
    $("roster-team").value = selectedTeam;
    renderRoster();
}

async function loadServerRoster()
{
    if (location.protocol === "file:")
    {
        $("data-status").textContent += " · Saved copy. Run server.py to refresh.";
        return;
    }
    try
    {
        const response = await fetch("/api/roster",
        {
            signal: AbortSignal.timeout(10000)
        });
        if (!response.ok)
        {
            throw new Error("No roster server");
        }
        applyRoster(await response.json());
    }
    catch (error)
    {
        $("data-status").textContent += " · Using bundled copy. API refresh needs server.py.";
    }
}

$("refresh").addEventListener("click", async () =>
{
    if (location.protocol === "file:")
    {
        $("data-status").textContent = "To fetch current rosters: run python3 server.py, then open http://localhost:8000.";
        return;
    }
    $("refresh").disabled = true;
    $("data-status").textContent = "Fetching all 30 ESPN rosters… Your current round will stay unchanged.";
    try
    {
        const response = await fetch("/api/refresh",
        {
            method: "POST", signal: AbortSignal.timeout(180000)
        });
        const data = await response.json();
        if (!response.ok)
        {
            throw new Error(data.error || "Roster refresh failed.");
        }
        applyRoster(data);
        $("data-status").textContent += " · Ready for your next practice round.";
    }
    catch (error)
    {
        $("data-status").textContent = "Couldn't refresh. Your " + roster.players.length + " saved players are still available. " + (error.message.includes("JSON") ? "Run the included Python server to enable refresh." : error.message);
    }
    finally
    {
        $("refresh").disabled = false;
    }
});

$("guess-form").addEventListener("submit", submitGuess);
$("player-input").addEventListener("input", updateSuggestions);
$("player-input").addEventListener("blur", closeSuggestions);
$("player-input").addEventListener("keydown", event =>
{
    if (event.key === "Escape")
    {
        closeSuggestions();
    }
    if (!$("suggestions").hidden && matches.length)
    {
        if (event.key === "ArrowDown" || event.key === "ArrowUp")
        {
            event.preventDefault();
            selected = (selected + (event.key === "ArrowDown" ? 1 : matches.length - 1) + matches.length) % matches.length;
            [...$("suggestions").children].forEach((option, index) => option.setAttribute("aria-selected", index === selected));
            $("player-input").setAttribute("aria-activedescendant", "suggestion-" + selected);
            $("suggestion-" + selected).scrollIntoView(
            {
                block: "nearest"
            });
        }
        if (event.key === "Enter" && selected >= 0)
        {
            event.preventDefault();
            choosePlayer(matches[selected]);
        }
    }
});
$("daily").addEventListener("click", () =>
{
    mode = "daily";
    day = new Date().toISOString().slice(0, 10);
    round = dailyRound();
    $("player-input").value = "";
    $("share-text").hidden = true;
    $("candidate-toggle").checked = false;
    render();
});
$("practice").addEventListener("click", () =>
{
    if (mode === "practice")
    {
        return;
    }
    if (!practiceRound)
    {
        startPractice();
    }
    else
    {
        mode = "practice";
        round = practiceRound;
        $("player-input").value = "";
        $("share-text").hidden = true;
        $("candidate-toggle").checked = false;
        render();
    }
});
$("new-game").addEventListener("click", startPractice);
$("next-round").addEventListener("click", startPractice);
$("hint").addEventListener("click", () =>
{
    if (checkDate() || $("hint").disabled)
    {
        return;
    }
    round.hints++;
    round.assisted = true;
    saveRound();
    render();
});
$("candidate-toggle").addEventListener("change", () =>
{
    if ($("candidate-toggle").checked)
    {
        round.assisted = true;
        saveRound();
    }
    render();
});
$("give-up").addEventListener("click", () =>
{
    if (!checkDate() && !finished(round) && confirm("Reveal the player and end this round?"))
    {
        round.gaveUp = true;
        saveRound();
        render();
    }
});
$("share").addEventListener("click", async () =>
{
    const won = round.guesses.includes(round.answer.id);
    let text = "NBA Wordle " + (mode === "daily" ? day : "Practice") + " · " + (won ? round.guesses.length : "X") + "/" + round.limit;
    text += round.assisted ? " · assisted" : " · unassisted";
    text += "\nRoster " + round.date.slice(0, 10) + "\n";
    for (const id of round.guesses)
    {
        const player = round.players.find(item => item.id === id);
        text += FIELDS.map(field =>
        {
            const status = compareValue(player, round.answer, field).status;
            return status === "match" ? "🟩" : status === "close" ? "🟨" : status === "unknown" ? "⬜" : "⬛";
        }).join("") + "\n";
    }
    try
    {
        await navigator.clipboard.writeText(text);
        $("message").textContent = "Copied your result grid.";
    }
    catch (error)
    {
        $("share-text").hidden = false;
        $("share-text").value = text;
        $("share-text").select();
        $("message").textContent = "Copy the selected result grid below.";
    }
});
for (const section of ["play", "roster"])
{
    $(section + "-nav").addEventListener("click", () =>
    {
        $("play-panel").hidden = section !== "play";
        $("roster-panel").hidden = section !== "roster";
        $("play-nav").classList.toggle("active", section === "play");
        $("roster-nav").classList.toggle("active", section === "roster");
    });
}
for (const id of ["roster-search", "roster-team", "roster-position"])
{
    $(id).addEventListener("input", () =>
    {
        rosterLimit = 36;
        renderRoster();
    });
}
$("load-more").addEventListener("click", () =>
{
    rosterLimit += 36;
    renderRoster();
});
$("close-dialog").addEventListener("click", () => $("player-dialog").close());
window.addEventListener("focus", checkDate);
setInterval(checkDate, 30000);
round = dailyRound();
applyRoster(roster);
render();
loadServerRoster();
