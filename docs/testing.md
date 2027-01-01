# Testing strategy

A case ships only when a program can solve it from the evidence, and cannot solve it by guessing.

## What is checked

| Risk | Check |
| --- | --- |
| The case cannot be solved | Scripted playthroughs reach a proven verdict by two different routes |
| Evidence is unreachable or broken | A validator checks every reference in the case pack and finds the source of every item |
| Guessing works | Every correct answer with no citations, and with irrelevant citations, is rejected |
| A wrong conclusion passes | Each wrong option is submitted with the best available evidence and rejected |
| The simulation lies | Firmware, boot and shell behaviour are tested against the documented behaviour of the real tools |
| The solution leaks | Wrong ties and rejected reports are scanned for the answer |
| Progress is lost | A save is written, reloaded and compared, and an old or damaged save is refused safely |
| Curriculum claims are false | Matrix states are recalculated from content and compared with what the game displays |
| Some people cannot play | An automated accessibility scan runs on every tool, and the case is completed by keyboard |
| A beginner gets stuck | Every guide step is checked to be unfinished before its own action and finished after it. A browser test completes the case using the guide's instructions |
| It breaks in a real browser | A browser test plays the full case on desktop and checks the layout on a phone |
| A shorter book cannot be finished | A browser test reads each one from the first page to the last, with a wrong answer in every chapter |
| A topic is missing | Every objective must have exactly one chapter, one job and one handbook page |

## What automated checks cannot settle

- Whether the mystery is enjoyable or the 45 to 60 minute target is right. That needs people to play it.
- Expert review. The brief asks for expert-reviewed solutions. The reference solution is written down for a reviewer, but no outside expert has signed it off.
- Whether players remember what they learned. That needs review results over days.

## Case 007

The computer on the bench follows rules, so it can be tested like one. For each fault a script finds the cause, proves it with what it saw, repairs it and hands in the report. Every other cause must be refused with a reason. A report is refused when the chosen observations leave a second cause open, even if the answer is right. Random play closes the last chapter in fewer than 5 runs out of 100, while two repairs other than the usual ones are accepted.

The browser test plays all eight chapters. It also opens a save from before the case was rebuilt, reloads in the middle, and works without 3D.

## Case 005

The network is tested in the same way, with eight faults: each is found, proved and mended by a script, and every other cause is refused. Addresses follow the real rules for subnets, so any address that would work is accepted, not only the one on the card. The browser test plays all eight chapters, moves cables by dragging, by clicking and by touch, and opens a save from before the rebuild.

## Case 004

The nine faults of the calls are tested in the same way. The other systems are tested by trying every setting: every line to the shore in both places, every lock with every password, every setting of the router, and the plans for the access points that should work or fail. Exactly the ones that would hold in real life may pass. Signal strength comes from a usual formula with distance, walls and floors. The numbers are believable, and they are not measured in a real building.

`tests/exam.test.ts` checks the situations of the test room: enough for each objective, a reason for every answer, no definitions, and nothing to gain from the length of the answers. It also checks when a topic counts as known, and that a rehearsal has the shares of the real test. `e2e/exam.spec.ts` plays six situations on a wide and a narrow screen, a whole rehearsal, one that runs out of time, and opens a lab. Nobody has checked the answers from outside.

`tests/standards.test.ts` holds what every long case has to keep. See [standards](standards.md).

## Guessing in the shorter books

Every choice has at least three options. A test plays “always the longest” and “always the shortest” against all jobs and all story questions. Neither may win 45 per cent of either group, or finish a single workbench job. The clue that proves an answer may not favour one place on the page. In a job with steps, any order that would work in real life is accepted.

A damaged practice record is put aside as `profile-damaged`, and the copy from the last good start takes its place. The player is told.
