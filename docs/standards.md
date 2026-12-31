# Standards for a long case

Drawn from two rebuilt cases, 007 (a computer) and 005 (a network). Two cases show what is a rule and what was only an accident of the first one. No outside player has tried either yet, so this page will change when they do.

## The shape

1. **Topic chapters.** Each serves one official objective. The player does a job on a machine that reacts, and is never asked to pick a written result.
2. **The deed.** Three people, papers, and traces that the player found while working. One person says something else when shown the right trace. The report has three parts.
3. **The last chapter.** Another place, a fault not seen before, and no help. Only this counts as “done somewhere new”.

Help goes down one way: a first task explained action by action, then a method to follow, then hints only on request, then nothing.

## Rules a test checks

`tests/standards.test.ts` runs over every long case.

| Rule | Why |
| --- | --- |
| Every chapter has a story, a goal, a result and what a professional knows | The player always knows what to do and why it matters |
| Help never goes up, and the last two chapters have none | Otherwise it proves nothing |
| Every choice has at least four options, and every wrong one its own reason | A wrong answer should teach |
| The right part of a report is not always the longest or the shortest | It cannot be guessed by its look |
| A right answer without evidence is refused, and so is one with every box ticked | Reasoning counts, not collecting |
| Some evidence leads nowhere | A real scene is not tidy |
| A sign has at least four believable causes | One cause is no investigation |
| The last chapter has at least six possible faults, none used before | It must be something new |
| Every chapter survives a save, and older and damaged saves open | Nobody loses progress |

Each case also has its own tests. They prove that every fault can be found, proved and mended, that every other cause is refused with a reason, that random play fails, and that more than one good repair is accepted.

## Rules a person has to check

- [ ] The pages of the reference book for each objective are read in full, and doubtful statements are in the [audit](audit.md). No text from the book is in the repository.
- [ ] Each technical claim is true outside the exam too. The machine never shows something that a real one would not.
- [ ] One idea per step, in everyday words. A technical word is explained where it first appears.
- [ ] Nothing asks the player to recall a definition.
- [ ] The controls for looking come before the controls for changing.
- [ ] Everything in the picture can also be done with buttons, and is written out as text.
- [ ] Every screen was looked at on a wide screen and at phone size. Names in the picture are readable, and nothing covers them.
- [ ] Clues that settle the deed come from the work itself.
- [ ] The end explains what the other causes would have looked like.
- [ ] The state is recorded honestly: what was not simulated, not tried and not reviewed.

## How to build one

1. **The machine,** in `src/sim/`. A plain state and a function for every action, without story. List its faults with `compare` from `src/sim/faults.ts`, which works out what each observation rules out.
2. **The words,** in `content/cases/<name>/case.yaml`: chapters, evidence, people and report.
3. **The rules,** in `src/<name>.ts`: call `longCase` from `src/longcase.ts` and say when each chapter is done.
4. **The screen,** in `src/ui/`: a bench for `Engine.tsx`. Add it to `LONG` in `App.tsx`.
5. **The book,** in `content/books/`: keep the heading and the chapter titles. If the chapters move, `moved` brings old saves to the same topic.
6. **The checks:** add the case to `tests/standards.test.ts` and to `BENCH` in `tools/matrix.ts`, and write its own unit test and browser test.
