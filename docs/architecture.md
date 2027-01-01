# Architecture

Phase 1 is a browser game with no server. A pure, deterministic case engine reads a case pack written as data, and every tool on the desk is a view onto that one engine.

## The layers

| Layer | What it owns | What it must never do |
| --- | --- | --- |
| Case pack (YAML) | Characters, dialogue, evidence, theories, files, logs, report rules | Contain code |
| Case engine (TypeScript) | State, evidence discovery, deductions, report assessment | Know anything about a specific case or about React |
| Simulators (TypeScript) | Workstation firmware and boot, Linux bench shell, Windows recovery shell | Emit results the simulated machine could not produce |
| Curriculum (YAML + TypeScript) | Objectives, lessons, checks, competence record | Read the story |
| Interface (React) | The desk and its tools | Decide whether an answer is right |

## How a move works

1. The interface sends an action, such as `run command` or `present evidence`.
2. The engine returns a new state and a list of observations, such as `esp.listed`.
3. Any evidence whose conditions are now met enters the notebook.
4. The state is saved in the browser.

The same actions in the same order always give the same state. That makes saves small, bugs repeatable and whole playthroughs testable without a browser.

## Decisions

| Decision | Reason |
| --- | --- |
| React, TypeScript and Vite, as suggested in the brief | Strong typing for case data and a fast local build |
| React Flow for the evidence board | Dragging, linking, panning and touch already work. A list view gives the same functions by keyboard |
| Our own terminal view instead of Xterm.js | Phase 1 needs line input and text output only. Plain page text works with screen readers, phones and copy and paste. Xterm.js becomes worthwhile when full-screen programs such as editors are simulated |
| Hand-written CSS instead of Tailwind | The desk is an illustrated scene, so shared utility classes save little |
| No FastAPI service yet | Nothing in Phase 1 needs a server. The first real need is accounts or syncing mastery with the Engineering Academy |
| Saves in the browser, with a copyable save code | Local-first and offline. The save carries a version number so later releases can migrate it |

## Adding a server later

The engine’s state is plain JSON, so a server only stores and returns it. FastAPI with SQLite would hold saves, competence records and case packs. PostgreSQL replaces SQLite when several people share one installation.

## Optional AI, Phase 6

AI may reword dialogue, explain a concept another way or draft a candidate case. It never decides whether a finding is correct. A drafted case has to pass the same validator as a hand-written one.

## More than one case

`src/cases.ts` lists every case. A case names its own tools, opening day, report title and the observation that proves its repair, so the engine and the screens have no story in them. A case may have an office network (`net.yaml`), a workstation, or both. Each case has its own save (`save:<case id>`). The single save from the first version is read as Case 001. Practice and lessons that one case opens are kept in the competence record, so they stay open in the others.

## The shorter books

`src/booktext.ts` reads the text files in `content/books/`, and `src/books.ts` offers the result. `src/ui/Casebook.tsx` shows an open book and `src/ui/Workbench.tsx` its jobs, of three kinds: parts to choose, steps to order and commands to type. A book needs no `GameState`. Its place is saved as `book:<id>`, and finished jobs go into the profile, where practice finds them.

## Long cases around a machine

Cases 004, 005 and 007 are books whose jobs run on a simulated machine. `src/sim/pc.ts`, `src/sim/lan.ts` and `src/sim/wifi.ts` hold the machines and know no story. `src/sim/faults.ts` replays what the player did on a machine with each other fault, and so works out which causes an observation leaves open. `src/longcase.ts` holds chapters, hints, evidence, reports and saves for all of them. `src/ui/Engine.tsx` is the shared screen, and each case brings its bench. [Standards](standards.md) says how to add one.

## Skill tree and ranks

`content/curriculum/tree.yaml` places every skill, and a test checks that each has exactly one place. `src/curriculum/ranks.ts` works out leaves and ranks from the profile, and keeps them apart: leaves come from skills, ranks from closed cases. The profile keeps lists that only grow: `solo` (skills ever done without help), `kept` (still known a day later), `elsewhere` (done without help somewhere new) and `clean` (cases with no report sent back). `slips` holds wrong ideas until they are mended. `settle` fills the first two from older records, and `keepRank` stores the rank that older records had earned. The new fields are optional, so an older record opens as it is.

## Discord status

`desktop/` holds a small Go program with the built game inside it, so a player needs nothing else installed. It serves the game on `127.0.0.1:4817` and passes the player's status to the Discord app over its local pipe. It answers only the game's own page and lets only four fields through. The Application ID is public and is built in from `desktop/discord-id.txt`; while that is empty, the page asks for one. `src/ui/discord.ts` looks for the program, and without it the switch does not appear. The status is removed when the player turns it off, closes the page or closes the program. `desktop/build.sh` builds it for this computer, and `desktop/build.sh all` makes the Windows and Mac downloads, which are not signed. `go test ./...` in `desktop/` tests it against a stand-in for the Discord app.

## Recordings

Music and rain are MP3 files in `public/audio/`, loaded after the first click and kept beside `index.html`. If they are missing, the game is silent but works. The end of the rain is laid over its beginning, so that it repeats without a gap.
