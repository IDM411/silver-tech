# The Digital Detective

A detective game for the browser that teaches IT support, networking and security through investigations. You examine a machine, question witnesses, tie evidence to theories and defend a written report. A right answer without evidence is sent back.

**Status:** Phase 1. One case can be played from start to finish: Case 001, *The Silent Workstation*.

## Run it

Needs a current Node.js release.

```sh
npm install
npm run dev        # play it locally
npm run build      # writes one self-contained file, dist/index.html
npm test           # engine, simulators, curriculum and full solutions
npm run build && npx playwright install chromium && npm run e2e   # full playthrough in a browser
```

Set `CHROMIUM` to a browser's path to use one you already have. Set `SHOTS` to a folder to save screenshots from the browser test.

## What works now

- An interview room, workstation bench, Linux bench terminal, Windows recovery prompt, file explorer, evidence board, notebook, library and report.
- A step-by-step guide for people with no computer knowledge. It gives one action at a time, says why, explains the result and helps less as the case goes on.
- Plain meanings for unfamiliar words, one click away.
- An original noir theme, sound effects and rain, each with its own volume. All of it is made in the browser, with no audio files.
- Four difficulty levels.
- Eight lessons with checks, and a competence record kept apart from story progress.
- Automatic saving in the browser, and a save code to move a case to another device.
- Everything runs without a server, an account or AI.

## What is not built

- Cases 002 onwards, and the Network+ and Security+ campaigns.
- The network laboratory, packet analyser and security operations centre.
- Skill trees, experience points, procedural variation and imported case packs.
- Optional AI features, accounts and any server.

Of the 63 CompTIA A+ objectives (220-1201 and 220-1202), 14 are partly covered and none is fully covered. This is not a complete exam course. No outside expert has reviewed the technical content yet.

This project is not affiliated with or endorsed by CompTIA. CompTIA, A+, Network+ and Security+ are its trademarks.

## Documents

- [Architecture](docs/architecture.md)
- [Curriculum structure](docs/curriculum.md)
- [Gameplay specification](docs/gameplay.md)
- [Testing strategy](docs/testing.md)
- [Simulation notes](docs/simulation-notes.md), which contain mild spoilers
- [Reference solution to Case 001](docs/spoilers/case-001-solution.md), which **gives the whole case away**

The case files in `content/` and the tests also contain the solution. Play first.
