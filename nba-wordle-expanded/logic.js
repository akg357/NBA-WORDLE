const FIELDS = ["team", "conference", "division", "position", "height", "age", "number", "experience", "country"];
const LIMITS =
{
    height: 2,
    age: 2,
    number: 5,
    experience: 2
};

function normalizeName(name)
{
    return name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function dailyIndex(day, total)
{
    let hash = 0;
    for (const letter of day)
    {
        hash = (hash * 31 + letter.charCodeAt(0)) >>> 0;
    }
    return hash % total;
}

function compareValue(guess, answer, field)
{
    const result =
    {
        value: guess[field], status: "miss", mark: "×"
    };
    if (guess[field] == null || answer[field] == null)
    {
        result.status = "unknown";
        result.mark = "?";
    }
    else if (guess[field] === answer[field])
    {
        result.status = "match";
        result.mark = "✓";
    }
    else if (Object.hasOwn(LIMITS, field))
    {
        result.status = Math.abs(guess[field] - answer[field]) <= LIMITS[field] ? "close" : "miss";
        result.mark = guess[field] < answer[field] ? "↑" : "↓";
    }
    else if (field === "position" && guess.position.split("-").some(part => answer.position.split("-").includes(part)))
    {
        result.status = "close";
        result.mark = "≈";
    }
    return result;
}

function finished(round)
{
    return round.guesses.includes(round.answer.id) || round.guesses.length >= round.limit || round.gaveUp;
}

function eligiblePlayers(players)
{
    // Don't choose an answer with missing numeric clues.
    return players.filter(player => ["height", "age", "number", "experience"].every(field => Number.isFinite(player[field])) && player.country);
}

function formatValue(player, field)
{
    if (player[field] == null)
    {
        return "—";
    }
    if (field === "height")
    {
        return Math.floor(player.height / 12) + "′ " + player.height % 12 + "″";
    }
    if (field === "number")
    {
        return player.jersey;
    }
    return String(player[field]);
}

function possiblePlayers(round)
{
    return round.pool.filter(candidate => round.guesses.every(id =>
    {
        const guess = round.players.find(player => player.id === id);
        return FIELDS.every(field =>
        {
            const known = compareValue(guess, round.answer, field);
            const possible = compareValue(guess, candidate, field);
            return known.status === possible.status && known.mark === possible.mark;
        });
    }));
}
