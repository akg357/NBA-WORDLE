const $ = id => document.getElementById(id);
const answers = PLAYERS.filter(player => player.answer);
let day = today();
let daily = true;
let answer;
let guesses = [];
let matches = [];
let selected = -1;

function today()
{
    const now = new Date();
    return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
}

function storageKey()
{
    return "nba-wordle-v2-" + ROSTER_VERSION + "-" + day;
}

function element(tag, text = "", className = "")
{
    const item = document.createElement(tag);
    item.textContent = text;
    item.className = className;
    return item;
}

function photo(player)
{
    const image = element("img");
    image.alt = "";
    image.src = player.photo;
    image.addEventListener("error", () => image.style.visibility = "hidden");
    return image;
}

function won()
{
    return guesses.includes(answer);
}

function finished()
{
    return won() || guesses.length >= MAX_GUESSES;
}

function startDaily()
{
    day = today();
    daily = true;
    answer = answers[dailyIndex(day, answers.length)];
    guesses = [];
    try
    {
        // Bring back today's guesses after a reload.
        const saved = JSON.parse(localStorage.getItem(storageKey())) || {};
        guesses = [...new Set(saved.guesses || [])].map(id => PLAYERS.find(player => player.id === id)).filter(Boolean).slice(0, MAX_GUESSES);
    }
    catch (error)
    {
        guesses = [];
    }
    render();
}

function startRandom()
{
    const others = answers.filter(player => player !== answer);
    daily = false;
    answer = others[Math.floor(Math.random() * others.length)];
    guesses = [];
    render();
    $("player-input").focus();
}

function saveDaily()
{
    try
    {
        localStorage.setItem(storageKey(), JSON.stringify({ guesses: guesses.map(player => player.id) }));
    }
    catch (error)
    {
        // The game still works if the browser blocks storage.
    }
}

function guess(player)
{
    $("player-input").value = "";
    closeSuggestions();
    // A new day started while the page was open.
    if (daily && day !== today())
    {
        startDaily();
        return;
    }
    if (finished() || guesses.includes(player))
    {
        return;
    }
    guesses.push(player);
    if (daily)
    {
        saveDaily();
    }
    render();
}

function guessRow(player)
{
    const row = element("li", "", "guess");
    const name = element("div", "", "player");
    name.append(photo(player), element("strong", player.name));
    const tiles = element("div", "", "tiles");
    for (const [field, label] of CLUES)
    {
        const clue = compareClue(player, answer, field);
        const tile = element("div", "", "tile " + clue.status);
        tile.append(element("small", label), element("span", formatClue(player, field) + (clue.arrow ? " " + clue.arrow : "")));
        const words = { match: "match", close: "close", miss: "no match" }[clue.status];
        const direction = { "↑": ", answer is higher", "↓": ", answer is lower" }[clue.arrow] || "";
        tile.setAttribute("role", "img");
        tile.setAttribute("aria-label", label + " " + formatClue(player, field) + ", " + words + direction);
        tiles.append(tile);
    }
    row.append(name, tiles);
    return row;
}

function showResult()
{
    const info = element("div");
    info.append(
        element("p", won() ? "You got it in " + guesses.length + "!" : "Out of guesses. It was"),
        element("h2", answer.name),
        element("p", answer.teamName)
    );
    const share = element("button", "Share");
    share.addEventListener("click", async () =>
    {
        try
        {
            await navigator.clipboard.writeText(shareText());
            share.textContent = "Copied!";
        }
        catch (error)
        {
            share.textContent = "Couldn't copy";
        }
    });
    const again = element("button", "Play another", "primary");
    again.addEventListener("click", startRandom);
    const buttons = element("div", "", "buttons");
    buttons.append(again, share);
    info.append(buttons);
    $("result").replaceChildren(photo(answer), info);
}

function shareText()
{
    const squares = { match: "🟩", close: "🟨", miss: "⬛" };
    const grid = guesses.map(player => CLUES.map(([field]) => squares[compareClue(player, answer, field).status]).join(""));
    const score = (won() ? guesses.length : "X") + "/" + MAX_GUESSES;
    return ["NBA Wordle " + (daily ? day + " " : "") + score, ...grid, location.origin].join("\n");
}

function render()
{
    const done = finished();
    // Newest guess first, so it is always next to the search box.
    $("guesses").replaceChildren(...guesses.map(guessRow).reverse());
    $("guess-form").hidden = done;
    $("result").hidden = !done;
    $("message").textContent = done ? "" : "Guess " + (guesses.length + 1) + " of " + MAX_GUESSES;
    if (done)
    {
        showResult();
    }
}

function closeSuggestions()
{
    $("suggestions").hidden = true;
    $("player-input").setAttribute("aria-expanded", "false");
    $("player-input").removeAttribute("aria-activedescendant");
    selected = -1;
}

function highlight(index)
{
    selected = index;
    [...$("suggestions").children].forEach((option, place) => option.setAttribute("aria-selected", place === index));
    $("player-input").setAttribute("aria-activedescendant", "option-" + index);
    $("option-" + index).scrollIntoView({ block: "nearest" });
}

function updateSuggestions()
{
    const query = normalizeName($("player-input").value);
    closeSuggestions();
    if (!query)
    {
        return;
    }
    matches = PLAYERS.filter(player => !guesses.includes(player) && normalizeName(player.name).includes(query)).slice(0, 6);
    const options = matches.map((player, index) =>
    {
        const option = element("div", "", "option");
        option.id = "option-" + index;
        option.setAttribute("role", "option");
        option.append(photo(player), element("strong", player.name), element("small", player.team));
        option.addEventListener("mousedown", event => event.preventDefault());
        option.addEventListener("click", () => guess(player));
        return option;
    });
    $("suggestions").replaceChildren(...(options.length ? options : [element("p", "No player found")]));
    $("suggestions").hidden = false;
    $("player-input").setAttribute("aria-expanded", "true");
    if (options.length)
    {
        highlight(0);
    }
}

$("player-input").addEventListener("input", updateSuggestions);
$("player-input").addEventListener("blur", closeSuggestions);
$("player-input").addEventListener("keydown", event =>
{
    if (event.key === "Escape")
    {
        closeSuggestions();
    }
    if ((event.key === "ArrowDown" || event.key === "ArrowUp") && selected >= 0)
    {
        event.preventDefault();
        highlight((selected + (event.key === "ArrowDown" ? 1 : matches.length - 1)) % matches.length);
    }
});
$("guess-form").addEventListener("submit", event =>
{
    event.preventDefault();
    if (selected >= 0)
    {
        guess(matches[selected]);
    }
});

startDaily();
