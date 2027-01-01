# Roadmap: from a broad game to one that builds skill

**A proposal.** Nothing on this page is built unless it says so. The state of each objective is in the [curriculum matrix](curriculum-matrix.md), and the reasons are in the [audit](audit.md).

## The change in one sentence

Replace 63 small choosing jobs with a few systems that really react, and let every case give its problems inside them.

## Systems to build, each used by several cases

| System | State today | Objectives it can serve |
| --- | --- | --- |
| Workbench in 3D: a computer, later a laptop and a phone, with parts, cables and faults | A computer runs in Case 007: parts, cables, power, memory, two mirrored discs and 16 faults | 1201: 1.1, 3.2-3.6, 5.1, 5.2; 1202: 4.4 |
| Network: addresses, services, router, Wi-Fi plan, faults | One runs in Case 005: cabinet, cables, ports, power over the cable, addresses, names, open doors and 8 faults. A small one runs in Case 002. Another runs in Case 004: a floor plan with Wi-Fi, lines to the outside, cables to make and trace, locks, a router and 9 faults | 1201: 2.1-2.8, 5.5; 1202: 1.7, 2.3, 2.10 |
| Windows desktop: tools, settings, users, logs, browser, malware | Only the command prompts exist | 1202: 1.2-1.7, 1.10, 2.2, 2.4, 2.6, 2.7, 2.11, 3.1, 3.4 |
| Linux and Mac | A Linux bench runs in Case 001 | 1202: 1.1, 1.8, 1.9, 4.8 |
| Phone | Nothing | 1201: 1.3, 5.4; 1202: 2.8, 3.2, 3.3 |
| Printers and screens | Nothing | 1201: 3.1, 3.7, 3.8, 5.3, 5.6 |
| Virtual machines and cloud | Nothing | 1201: 4.1, 4.2; 1202: 1.11, 4.9 |
| People and paper: talks, tickets, change plans, custody | Interviews and reports run in Cases 001 and 002 | 1202: 2.1, 2.5, 2.9, 4.1-4.3, 4.5-4.7, 4.10 |

## Order of work

Each step is one branch and one pull request that can be reviewed alone.

1. **Corrections.** *Done.* The ten technical mistakes, the guessable choices and a backup for damaged saves.
2. **The benchmark case.** *Built, and waiting for people to play it.* Case 007, as described below. Change it until it is good.
3. **Standards.** *Written,* after the second rebuilt case and not after the first, because two cases show what is really shared. See [standards](standards.md).
4. **Two records.** *Built.* Detective progress and knowledge, apart. See below.
5. **Networks,** Cases 004 and 005. *Both are built, and waiting for people to play them.*
6. **The Windows desktop,** Cases 010, 011 and 013. *Next.* This is the largest system, and it answers the shortage of software troubleshooting.
7. **Phones, printers, screens, cloud,** Cases 003, 006, 008, 009 and 014.
8. **People, safety and procedure,** Cases 012, 015 and 016. Custody, safety and tickets become part of every case.
9. **Cases that mix everything,** with faults that change each time and no help, then readiness checks for each exam domain.
10. **Review from outside:** a qualified technician and several beginners. Only then can an objective become “Validated”.

Network+ and Security+ wait until step 10 is done.

## The benchmark: Case 007, The Clockmaker's Engine

**Why this one.** Hardware is 25 per cent of Core 1, and hardware and network troubleshooting another 28. The case serves six objectives (1201-3.3 to 3.6, 5.1 and 5.2), all by choosing or ordering today. The parts of a computer come before almost everything else in the matrix. Case 001 is already the strongest case, so a rebuild there would teach us less.

**What the player does**

| Stage | Help | What happens |
| --- | --- | --- |
| Meet the machine | Full, one action at a time | Take the side off, name parts by touching them, take one out and put it back |
| The first fault | Some | The machine reacts truthfully: lamps, beeps, fans, smell, picture. The player lists what could be wrong, tests one thing at a time and sees each result |
| The second fault | Only if asked for | Another fault with a similar symptom but another cause |
| The deed | None | Physical evidence in the machine settles who did what. Witnesses disagree, and some clues lead nowhere |
| The report | None | Diagnosis, the test that proves it, what was ruled out and how |
| A week later | None | A different computer with a fault not seen before. Only this counts as “Independently assessed” |

**What makes it an investigation:** at least three believable causes for each symptom; tests that cost time; careless handling with real results, such as a part damaged by static or evidence spoiled by a hasty repair; more than one right way through; and an explanation at the end of what professionals would do.

**Done when**

- The simulation gives the right symptom for every combination of the faults it offers, and tests prove it.
- “Always the first”, “always the longest” and random play all fail to close the case.
- It can be finished by mouse, by keyboard, by touch and with a screen reader, and with movement turned down.
- An old save of Case 007 opens and keeps its place or its closed state.
- The pages of the reference book for its objectives have been read in full, and each technical claim has a source.
- A beginner has finished it and can say in their own words how they found the fault.

**Where it stands**

| Goal | State |
| --- | --- |
| The right symptom for every fault | Tested for each fault, and for two at once where they stop the start. Three at once are not tested |
| Guessing fails | Tested in `tests/clockmaker.test.ts`, with random play too |
| Mouse, keyboard, touch, less movement | A browser test plays all chapters with the buttons. The picture itself is tested with clicks and dragging only, and nobody has tried it with a screen reader |
| Old saves | Tested. An open one keeps its chapter number, and a closed one stays closed |
| Pages read, claims with a source | The pages are read. A qualified person has not checked the case |
| A beginner has finished it | Not yet |

Tests on the bench cost time only where time matters, with the dying disc. Smells and swollen parts are not in it yet.

## Two separate records

| | Detective progress | Knowledge |
| --- | --- | --- |
| Counts | Cases closed, evidence found, quality of reports, places and tools opened | What the player can do, for each objective |
| Shown as | Rank, tools, trophies, the story | The skill tree, in five steps: met, done with help, done alone, done somewhere new, still known later |
| Raised by | Closing cases well | Doing the thing. Heavy help or a lucky guess does not raise it |
| Also keeps | Nothing about skill | Wrong ideas shown by mistakes, how much help was used, and which case to try next |

Ranks already earned stay. The profile gets a second version, and the old one is kept as a backup. The two records need new fields, not a new architecture. *Built, except for these: how much help was used is kept only as with or without, evidence found does not count for the detective, and the next case suggested is simply the first open one.*

## How each case is judged

Technical accuracy, learning, fit with the exam, enjoyment, story, quality of interaction, difficulty, use in new settings, accessibility and reliability. Each gets a written finding with its evidence. Passing tests is needed for some of these and proves none of enjoyment, learning or story.

## Decisions so far

| Date | Decision | By |
| --- | --- | --- |
| 31 Dec 2026 | The reference book is the foundation, and the official objectives settle any difference | Project owner, with our reading of “cross-reference” |
| 31 Dec 2026 | The book's text stays out of the repository and the game. Page references only | Our caution, for copyright |
| 31 Dec 2026 | States are worked out from content, never typed in | Existing rule of the project |
| 31 Dec 2026 | Case 007 becomes the benchmark, around the 3D computer | Project owner |
