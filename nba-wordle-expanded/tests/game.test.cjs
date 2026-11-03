const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");
const root = path.join(__dirname, "..");

// These little page objects let the game checks run without extra packages.
class Element
{
    constructor()
    {
        this.children = [];
        this.value = "";
        this.disabled = false;
        this.hidden = false;
        this.checked = false;
        this.events = new Map();
        this.style = Object.create(null);
        this.classList =
        {
            toggle()
            {
            }
        };
    }
    append(...children)
    {
        this.children.push(...children);
    }
    replaceChildren(...children)
    {
        this.children = children;
    }
    setAttribute()
    {
    }
    removeAttribute()
    {
    }
    focus()
    {
    }
    select()
    {
    }
    addEventListener(event, handler)
    {
        this.events.set(event, handler);
    }
}
const elements = new Map();
const saved = new Map();
const context = vm.createContext(
{
    console, URL, AbortSignal,
    document:
    {
        getElementById(id)
        {
            if (!elements.has(id))
            {
                elements.set(id, new Element());
            }
            return elements.get(id);
        },
        createElement()
        {
            return new Element();
        }
    },
    localStorage:
    {
        getItem(key)
        {
            return saved.get(key);
        },
        setItem(key, value)
        {
            saved.set(key, value);
        }
    },
    location:
    {
        protocol: "file:"
    },
    window:
    {
        addEventListener()
        {
        }
    },
    navigator:
    {
        clipboard:
        {
            async writeText(text)
            {
                context.copied = text;
            }
        }
    },
    confirm()
    {
        return true;
    },
    setInterval()
    {
    }
});
for (const file of ["players.js", "logic.js", "app.js"])
{
    vm.runInContext(fs.readFileSync(path.join(root, file), "utf8"), context);
}
function run(code)
{
    return vm.runInContext(code, context);
}
function click(id)
{
    return elements.get(id).events.get("click")();
}
function submit(name)
{
    elements.get("player-input").value = name;
    elements.get("guess-form").events.get("submit")(
    {
        preventDefault()
        {
        }
    });
}
assert.ok(run("roster.players.length") >= 350);
assert.equal(run("new Set(roster.players.map(p => p.teamId)).size"), 30);
assert.equal(run("new Set(roster.players.map(p => p.id)).size"), run("roster.players.length"));
assert.equal(run('normalizeName("Nikolá Jokić")'), "nikolajokic");
run('const a = Object.create(null); const b = Object.create(null); a.height = 80; b.height = 82;');
assert.equal(run('compareValue(a, b, "height").status'), "close");
run("b.height = 83");
assert.equal(run('compareValue(a, b, "height").status'), "miss");
assert.equal(run('compareValue(a, b, "height").mark'), "↑");
run("a.height = null");
assert.equal(run('compareValue(a, b, "height").status'), "unknown");
submit("Fake player");
assert.equal(run("round.guesses.length"), 0);
const wrong = run("round.players.find(p => p.id !== round.answer.id).name");
submit(wrong);
submit(wrong);
assert.equal(run("round.guesses.length"), 1);
assert.ok(run("possiblePlayers(round).some(p => p.id === round.answer.id)"));
assert.equal(run("dailyRound().guesses.length"), 1);
submit(run("round.answer.name"));
assert.equal(elements.get("guess-button").disabled, true);
assert.equal(elements.get("won").textContent, 1);
run("render(); render();");
assert.equal(elements.get("played").textContent, 1);
run('$("difficulty"); $("practice-conference"); $("practice-position");');
elements.get("difficulty").value = "6";
elements.get("practice-conference").value = "East";
elements.get("practice-position").value = "G";
run("startPractice();");
assert.equal(run("round.limit"), 6);
assert.equal(run("round.answer.conference"), "East");
assert.ok(run('round.answer.position.includes("G")'));
assert.equal(elements.get("hint").disabled, true);
assert.equal(elements.get("candidate-toggle").disabled, true);
const practiceAnswer = run("round.answer.id");
click("daily");
click("practice");
assert.equal(run("round.answer.id"), practiceAnswer);
const names = run("round.players.filter(p => p.id !== round.answer.id).slice(0, 7).map(p => p.name)");
for (const name of names)
{
    submit(name);
}
assert.equal(run("round.guesses.length"), 6);
assert.equal(elements.get("guess-button").disabled, true);
assert.equal(elements.get("played").textContent, 1);
elements.get("difficulty").value = "10";
run("startPractice();");
const hintNames = run("round.players.filter(p => p.id !== round.answer.id).slice(0, 2).map(p => p.name)");
hintNames.forEach(submit);
assert.equal(elements.get("hint").disabled, false);
click("hint");
assert.equal(run("round.hints"), 1);
assert.equal(run("round.assisted"), true);
click("give-up");
assert.equal(run("finished(round)"), true);
const frozenAnswer = run("round.answer.id");
run("applyRoster(BUNDLED_ROSTER)");
assert.equal(run("round.answer.id"), frozenAnswer);
run('localStorage.setItem(storagePrefix + "-" + day, "broken"); round = dailyRound();');
assert.equal(run("round.guesses.length"), 0);
console.log("Passed: full roster, nine-clue rules, missing data, duplicate guesses, win/loss, saves, filters, hard mode, hints, give up, mode switching, stats, and refresh isolation.");
