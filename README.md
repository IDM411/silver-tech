# The Digital Detective

A detective game for the browser that teaches IT support, networking and security through investigations. You examine a machine, question witnesses, tie evidence to theories and defend a written report. A right answer without evidence is sent back.

**Status:** sixteen cases stand on a bookshelf, and a click on a book starts its case. Two are long cases with a whole office to search: Case 001, *The Silent Workstation*, about a computer that will not start, and Case 002, *The Second Doorman*, about a computer that is sent to the wrong place on the network. Cases 003 to 016 are shorter books, and share all 63 A+ topics between them. Three of these have been rebuilt around a machine that reacts: Case 007, *The Clockmaker's Engine*, around a computer in 3D, Case 005, *The Switchboard*, around a network that the player plugs together, tests and repairs, and Case 004, *The Lighthouse Signal*, around Wi-Fi. They set the [standards](docs/standards.md) for the others, and nobody outside has tested them yet.

## Run it

Needs a current Node.js release.

```sh
npm install
npm run dev        # play it locally
npm run build      # writes dist/index.html and its recordings, dist/audio/
npm test           # engine, simulators, curriculum and full solutions
npm run build && npx playwright install chromium && npm run e2e   # full playthrough in a browser
```

Set `CHROMIUM` to a browser's path to use one you already have. Set `SHOTS` to a folder to save screenshots from the browser test.

## What works now

- An interview room, workstation bench, network map, office computers with a Windows Command Prompt, Linux bench terminal, Windows recovery prompt, file explorer, evidence board, notebook, library and report.
- A step-by-step guide for people with no computer knowledge. It gives one action at a time, says why, explains the result and helps less as the case goes on.
- Plain meanings for unfamiliar words, one click away.
- Recorded noir music and rain, and sound effects made in the browser, each with its own volume. The recordings and their licences are listed in [`public/audio/CREDITS.md`](public/audio/CREDITS.md). Music: “Night on the Docks - Sax” Kevin MacLeod (incompetech.com), licensed under Creative Commons: By Attribution 4.0, https://creativecommons.org/licenses/by/4.0/, and “Satin Danger” Kevin MacLeod, CC0. Rain: Kresiek The Furry, CC0. Sliding books: Kenney, CC0.
- In Case 007, a computer in 3D with 16 possible faults. Its lamps, beeps and screen follow from what is in it, and a report is accepted only if what the player saw rules out the other causes. The last fault changes each time.
- In Case 004, a plan of a house with two access points to place and a live map of their signal, a cable with eight wires to put into a plug, a lock to attack and then to choose, and 9 possible faults.
- In Case 005, a network cabinet with cables to move, computers to question and 8 possible faults. Any repair that would work in real life is accepted.
- In the other shorter books every chapter has a story, three clues, a job at the workbench, a question and a proof. The jobs are done by trying: fit parts, open and shut ports, put steps in order or type commands from a note, and see what happens.
- A handbook with every point of the A+ topics in plain words, to look things up in.
- Four difficulty levels in the two long cases.
- A test room with 136 situations of our own, short rehearsals against the clock, labs with strange faults, and a page that says how ready you are for each test.
- Practice that brings back commands with less help each time, and workbench jobs in a new order.
- Thirteen lessons with checks, and a competence record kept apart from story progress.
- Automatic saving in the browser for each case, and a save code to move a case to another device.
- One code that moves all progress to another browser.
- An optional Discord status, off until the player turns it on. It works only in the computer version (one program with the game inside it, built by `desktop/build.sh`, which needs Go), because a web page cannot reach the Discord app. It shows the game, the case and the chapter number, and never clues or answers. The game's Discord Application ID goes in `desktop/discord-id.txt`. While that file is empty, the game asks the player for one.
- A skill tree with a leaf for each of the 85 skills, detective ranks that count closed cases, a list of wrong ideas to look at again, and a trophy shelf with one object from each closed case.
- Everything runs without a server, an account or AI.

## What is not built

- The Network+ and Security+ campaigns.
- A full simulation behind Cases 003 to 016, except Cases 004, 005 and 007. Their workbench answers each choice with a written result.
- A free network laboratory outside a case, packet analyser and security operations centre.
- Skill trees, experience points, procedural variation and imported case packs.
- Optional AI features, accounts and any server.

Of the 63 CompTIA A+ objectives (220-1201 and 220-1202), every one has a chapter, a job and its points in the handbook. Not every point is practised, and none meets the project's strict test for full cover, which asks for every point to be used in two cases. This is not a complete exam course, and it does not replace practice exams. No outside expert has reviewed the technical content yet.

This project is not affiliated with or endorsed by CompTIA. CompTIA, A+, Network+ and Security+ are its trademarks.

## Documents

- [Architecture](docs/architecture.md)
- [Curriculum structure](docs/curriculum.md)
- [Curriculum matrix](docs/curriculum-matrix.md), [audit](docs/audit.md) and [roadmap](docs/roadmap.md)
- [Gameplay specification](docs/gameplay.md)
- [Testing strategy](docs/testing.md)
- [Simulation notes](docs/simulation-notes.md), which contain mild spoilers
- [Reference solution to Case 001](docs/spoilers/case-001-solution.md), which **gives the whole case away**
- [Reference solution to Case 002](docs/spoilers/case-002-solution.md), which does the same for that one

The case files in `content/` and the tests also contain the solution. Play first.
