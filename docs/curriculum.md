# Curriculum structure

Campaign I follows the published CompTIA A+ V15 objectives: 27 in Core 1 (220-1201) and 36 in Core 2 (220-1202). One case touches some of them and completes none.

## Exam versions

| Campaign | Exam | Status on 31 December 2026 |
| --- | --- | --- |
| The Broken Machine | A+ 220-1201 and 220-1202 (V15) | Current. Launched March 2025, retirement estimated for 2028 ([CompTIA](https://www.comptia.org/en/certifications/a/core-1-and-2-v15/)) |
| The Invisible Network | Network+ N10-009 | Current. Retirement estimated for 2027 ([CompTIA](https://www.comptia.org/en-us/certifications/network/)), so check for a successor before Phase 4 |
| The Adversary | Security+ SY0-801 (V8) | Launched 17 November 2026 ([CompTIA](https://www.comptia.org/en/certifications/security/v8/)). Build Phase 5 on this version, not SY0-701 |

## What each lesson contains

- Prerequisites and the objectives it serves.
- An explanation written for the moment the player needs it.
- A diagram or worked example.
- Common misconceptions.
- A check in familiar terms and another in an unfamiliar setting.
- A remedial note for each wrong answer.
- A later review with a different question.

## The traceability matrix

Each objective has a row that names its lessons, exercises, investigations and assessments. A row has one of three states:

| State | Meaning |
| --- | --- |
| Planned | No content yet |
| Partial | At least one bullet of the objective is taught and used in a case |
| Covered | Every published bullet is taught, practised in two contexts and assessed |

The game works out these states from the content files. Nobody can set a row to covered by hand, and the game makes no coverage claim beyond the matrix.

## Competence is separate from progress

For each concept the record holds six kinds of proof: explain, recognise, apply, troubleshoot, justify and retain. Each is earned by a specific act. Running a disk health command proves application. Citing it correctly in the report proves justification. Only a review at least one day later proves retention.

## Concepts in Case 001

| Concept | Core objectives it serves in part |
| --- | --- |
| UEFI, legacy boot and Secure Boot | 220-1201 3.5, 220-1202 2.7 |
| GPT, MBR and the EFI system partition | 220-1202 1.1, 1.2 |
| Drive health and SMART | 220-1201 3.4, 5.2 |
| The Windows boot chain and its repair | 220-1202 1.5, 3.1 |
| The real-time clock and time drift | 220-1201 5.1, 220-1202 3.1 |
| Power and board checks | 220-1201 3.6, 5.1, 220-1202 4.4 |
| Event logs | 220-1202 1.4 |
| Evidence handling | 220-1202 1.9, 4.6 |

## Concepts in Case 002

| Concept | Core objectives it serves in part |
| --- | --- |
| Addresses, masks and gateways | 220-1201 2.5, 2.6, 220-1202 1.5, 1.7 |
| DHCP | 220-1201 2.1, 2.3, 2.4, 2.6, 220-1202 1.7 |
| DNS | 220-1201 2.1, 2.3, 2.4, 220-1202 1.5, 1.7 |
| Finding where a connection fails | 220-1201 5.5, 220-1202 1.5 |
| Certificate warnings, spoofing and impersonation | 220-1202 2.5, 2.11, 4.1 |
| Event logs, used again | 220-1202 1.4 |

Together the two cases touch 24 of the 63 objectives in part. None is fully covered.

## Sources

- [Core 1 objectives, document version 4.0](https://lecbyo.files.cmp.optimizely.com/download/34be017cb73211ef8985a6f347fbf652)
- [Core 2 objectives, document version 4.0](https://lecbyo.files.cmp.optimizely.com/download/cefedfb2b8a511ef809306d06d323538)

## Cases 003 to 016

Each of the 63 A+ objectives has one chapter in one of these books, one job and one page in the handbook. `tests/books.test.ts` checks this. The handbook was compared with the published objectives by hand and by a word search. An expert has not reviewed it.

The strict states above (planned, partial, covered) are still worked out from the lessons alone. A chapter does not make an objective “covered”.

Everything is in `content/books/` as plain text: `stories-*.txt`, `jobs-*.txt` and `cards-*.txt`. The form is described at the top of each file.
