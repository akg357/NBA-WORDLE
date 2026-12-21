// Game rules. Nothing in this file touches the page.
const MAX_GUESSES = 8;
const CLUES = [
    ["team", "Team"],
    ["conference", "Conf"],
    ["position", "Pos"],
    ["height", "Height"],
    ["age", "Age"],
    ["number", "Jersey"]
];

// How far off a number can be and still count as close.
const CLOSE = { height: 2, age: 2, number: 5 };

// Ignore accents, spaces, and punctuation, so "Doncic" finds "Dončić".
function normalizeName(name)
{
    return name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

// Turn a date into a player, so everyone gets the same one each day.
function dailyIndex(day, total)
{
    let hash = 0;
    for (const letter of day)
    {
        hash = (hash * 31 + letter.charCodeAt(0)) >>> 0;
    }
    return hash % total;
}

function compareClue(guess, answer, field)
{
    if (guess[field] == null)
    {
        return { status: "miss", arrow: "" };
    }
    if (guess[field] === answer[field])
    {
        return { status: "match", arrow: "" };
    }
    if (field in CLOSE)
    {
        const near = Math.abs(guess[field] - answer[field]) <= CLOSE[field];
        return { status: near ? "close" : "miss", arrow: guess[field] < answer[field] ? "↑" : "↓" };
    }
    if (field === "position")
    {
        const shared = guess.position.split("-").some(part => answer.position.split("-").includes(part));
        return { status: shared ? "close" : "miss", arrow: "" };
    }
    return { status: "miss", arrow: "" };
}

function formatClue(player, field)
{
    if (player[field] == null)
    {
        return "—";
    }
    if (field === "height")
    {
        return Math.floor(player.height / 12) + "'" + player.height % 12 + "\"";
    }
    return field === "number" ? "#" + player.jersey : String(player[field]);
}
