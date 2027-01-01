# Gameplay specification

The player wins by proving a conclusion, not by picking it. A right answer without evidence is sent back.

This page avoids the solution to Case 001, so it is safe to read before playing.

## The loop

1. Take the briefing.
2. Question witnesses and record what they claim.
3. Examine the machine, its firmware and its drive.
4. Read a library entry when something is unfamiliar.
5. Pin theories to the board and tie evidence to them.
6. Test a repair on a copy of the drive.
7. Submit the report and defend it.

Steps 2 to 6 can happen in any order.

## The desk

| Tool | What the player does there |
| --- | --- |
| Case files | Read the briefing, objectives and unresolved threads |
| Workstation bench | Open the case, test parts, change firmware settings, fit drives, power on |
| Bench terminal | Attach, image, verify, mount and examine the drive with Linux commands |
| Recovery console | Repair the boot files with Windows commands |
| File explorer | Read recovered documents, messages and event logs |
| Interview room | Question witnesses and confront them with evidence |
| Evidence board | With the guide on: answer one plain question at a time. Without it, or by choice: pin theories on cork and tie evidence as supporting or contradicting |
| Notebook | Review automatic discoveries and write private notes |
| Case notes | Open from any screen as a small pop-up: who each person is, what they said, when they came and went, and all the evidence |
| Library | Practise skills, see the path ahead, read lessons and take checks |
| Report | State conclusions, cite evidence and answer a challenge |

The network laboratory, packet analyser and security operations centre arrive with the cases that need them. They do not appear on the desk as empty rooms.

## Kinds of evidence

| Kind | How it arises |
| --- | --- |
| Unverified claim | Someone said it |
| Established fact | A record shows it |
| Technical finding | A test showed it |
| Circumstantial | It fits a theory but proves nothing alone |
| Contradicted claim | The player tied a record against it |
| Not proved yet | A theory on the board |
| Coincidence | The player showed that a real event had no bearing |
| Root cause | A technical theory confirmed by a successful repair |

Evidence is sorted by what it is about wherever it is listed: errors and odd settings, records of events, tests and checks, what witnesses said, and Orrell's own papers. Theories are sorted into what broke, how, when and who.

## Consequences

- A wrong tie on the board gets a reply that explains the weakness without naming the answer.
- Writing to the original drive spoils its hash. The case can still be solved, but the report has to answer for it.
- An unsupported report comes back with the weak section named.

## Difficulty

| Level | Help given |
| --- | --- |
| Apprentice Detective | The step-by-step guide, for people with no computer knowledge, and full feedback |
| Investigator | Hints on request and full feedback. The guide can be switched on |
| Consulting Detective | No hints, brief feedback, more evidence required for each finding |
| Master Detective | As Consulting, with no list of theories suggested by the evidence and no named weak section |

## The guide

The guide is a panel beside every tool. It exists because the first player, a beginner, got stuck at the workstation bench: the only help was on the desk.

- Each step has one action, the reason for it, and an explanation of the result.
- The control to use is lit up. Commands are explained word by word, and can be typed or run from the panel.
- Short questions check that the player can say what a result means before moving on.
- One step never asks for more than one idea. On the evidence board each step is one everyday yes or no question: the player picks the proof from three, answers, and reads the answer with its proof. A wrong answer in this view is explained and not counted. The report works the same way: seven plain questions, one at a time, each with a short choice of proof and a check before moving on. The full report, in technical words, is one click away, and it is what players see without the guide. Two earlier versions of the board used cork, with menus and threads, and the first player got lost in both.
- Longer steps show a list of what is done and what is left. The report is written one section at a time, and sections that come back are listed with what they need.
- The guide only reads the state of the game, so a player can wander off, turn it off or come back at any time.

## The test room

It shows what has stayed, in the form of the real tests. It is opened from the shelf or the library, and nothing in it changes the rank or the skill tree, except that a lab counts like any other job.

- **Six situations.** Somebody has a problem, and the player decides what to do. Handing in an answer and saying “I am sure” or “I am guessing” is one click. Then every answer shows its reason, and a mistake leads to the handbook and the case. What went wrong comes first the next time, with another situation on the same topic.
- **Known** means right and sure in two different situations, at least 16 hours apart. It is checked again after two weeks, and one mistake or guess begins it anew.
- **Rehearsal.** Three workbench jobs and 27 situations in 30 minutes, shared out like the real test. About the situations nothing is said before the end. What was not reached counts as wrong in the result, and not against the topic. It is lost if the player leaves.
- **Labs.** The benches of Cases 004, 005 and 007 with a random fault, no hint and a report. Each opens when its case is closed, because the case teaches the bench.
- **Are you ready?** The parts of each test with their weight. “Ready” asks for four fifths of the topics known in every part, and two rehearsals in a row with at least 85 per cent. This is our own bar. The page says so, and that it does not forecast a mark.

The situations are in `content/exam/`, with the form explained at the top. They are our own, and none comes from a real test or from the reference book.

## Practice

One case shows a command once, and nobody remembers a command from that. The library has a practice section with 13 jobs: nine commands and four choices. Each sets a skill from the case in a new situation.

- Help is taken away: the whole line, then part of it, then nothing.
- A skill done from memory comes back after 1 day, 3 days, a week and 3 weeks. Forgetting it brings the help back.
- Other correct ways of typing a line are accepted. A dangerous mistake, such as copying in the wrong direction, gets its own explanation.
- A skill appears once the player has met it in the case. Progress is kept in the browser with the competence record, apart from any one save.
- “Your path” shows where the player is between a guided case and professional work. It says plainly which parts are not built.

## Skill tree, ranks and trophies

- The tree has one leaf for each of the 85 skills: the 63 workbench jobs and the 22 practice jobs from Cases 001 and 002. Nine boughs group them, with first steps near the trunk and harder work at the tips. The order is our own judgement and locks nothing.
- A leaf is dark until the skill is met, a bud once it is tried, lit once it is done without help, and a star while it is still known a day or more later. “Without help” means at the first try at a workbench, or from memory in practice.
- Ranks run from Recruit to Commissioner. They count closed cases, and nothing about skill. There are no points. A rank is never lost, also not one that was earned when skills still made the rank.
- What a player can do is shown by the tree alone: met, done without help, done without help somewhere new, still known a day later. “Somewhere new” comes from the last chapter of a rebuilt case, where nothing helps.
- A wrong answer in a shorter book, at its workbench or in Cases 004, 005 and 007 is kept as something to look at again, with the reason. It goes away when the job of that topic works at the first try in practice.
- Work from before the ranks counts where the record shows how it was done. The first go at a workbench job was not marked as helped or not before, so those jobs show as buds until practice proves them.
- Each closed case puts one object on the shelf below the books. Its name is not shown before that.
- A full tree means that every job in the game was done alone. It does not mean ready for the exam, and the page still says so.

Terms that sound alike, such as UEFI settings and boot configuration, are explained side by side at the step where they meet and again in the library.

## Interviews

The player talks to one person at a time. Each answer opens under its question, with what it added to the notebook. The first version kept the questions and the answers in separate boxes, and the first player disliked it.

## Sound

Two recorded pieces take turns: a slow one for saxophone and electric piano, and a darker one for vibraphone. Neither has drums, because the first player found brushed drums very annoying. The player can switch between them in the Sound panel, which also credits them. The rain is a recording too. A book makes a short sliding sound when the mouse pulls it out. Effects mark what happened: a chime for new evidence, a plucked string for a thread that holds, a gavel when the report reaches counsel. No information is given by sound alone. Music, effects and rain have separate volumes, and one button turns everything off.

## Not in Phase 1

Experience points, procedural variation, imported case packs and AI are later phases.

## Less help as the cases go on

In Case 002 a guide step for a skill that was used before says what to do and keeps the line hidden. The player tries it, and can ask to see the line. New skills are still shown in full.

## The bookshelf and the shorter books

The title screen is a bookshelf. All sixteen books can be opened at any time, and a click starts or continues one. Practice, the path and the handbook are beside it.

The player asked to learn by doing and not by memorising. So a chapter never asks for a definition. It goes: read the scene, look at three clues, do a job at the workbench, answer a question about the case, and choose the clue that proves it. At the workbench every choice can be tried, a wrong one shows its consequence, and nothing is lost by it. The handbook is always open for looking things up.
