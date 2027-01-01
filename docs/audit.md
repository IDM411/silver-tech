# Audit of the game and the reference book

31 December 2026. It describes the game on `main` at `3553d9d`. Nothing in the game was changed for it.

## How it was done

- **Game:** every job, story, lesson and practice file was read by script and counted, and the source code was read. The technical content was checked by its author, not by an outside expert.
- **Book:** *CompTIA A+ Complete Study Guide*, Sixth Edition (Docter and Buhagiar, 2025), both volumes, 1,924 pages. The whole text was searched by script for each line of the official objectives. The tables of contents, the closing summaries of all 23 chapters and the section on motherboard, memory, processor, power and drive faults (vol. 1, pp. 702-735) were read closely. **The other pages were searched, not read line by line.** Each case must have its own pages read before it is rebuilt. For Case 005 these are now read: vol. 1, pp. 348-381, 392-429 and 439-480, and most of vol. 2, pp. 236-260. For Case 004: vol. 1, pp. 326-333, 489-526 and 735-763, and vol. 2, pp. 505-520.
- **Official objectives:** the two CompTIA documents, version 4.0, for 220-1201 and 220-1202 (V15). The book and the game are for the same version.

## What the game does well

| Strength | Why it should stay |
| --- | --- |
| The code separates rules, case content and screens | New simulations can be added without a rewrite |
| Cases 001 and 002 run on real simulations of a Linux bench, a Windows recovery prompt, a machine and a network | They are the only places where a player truly practises |
| A report without evidence is sent back | It rewards reasoning, not guessing |
| Help fades in the long cases and in practice | It is the right pattern for every later case |
| One story across 16 books, a clear look, recorded music | It is the identity of the game |
| Coverage is worked out from content | Nobody can claim it by hand |

## What is weak

This is the state before the rebuild of Cases 004, 005 and 007, except where a line says otherwise.

1. **Most of the game is choosing, not doing.** Of the 63 jobs, 51 are choices with written results, 9 put steps in order and 3 ask for typed lines with fixed replies. No job in Cases 003 to 016 runs on a simulation.
2. **The breadth is thin.** Every objective is introduced. At most 79 of the 1,240 lines in the official list are carried out in a system that reacts. No objective is assessed without help in a new setting, and none has been validated.
3. **Choices can be guessed.** 205 of 229 choosing parts have only two options. The right one is the longest in 73 per cent, and 17 of the 51 choosing jobs fall to “always take the longest”. In the stories the right answer is the longest in 64 of 77 questions.
4. **One pattern repeats 63 times:** three clues, a job, a question, a proof. The clues are nearly all relevant, there is seldom a second believable explanation, and nothing goes wrong if the player is careless.
5. **Ten technical mistakes** were found in an earlier review, such as steps that need no fixed order being given one. They were corrected on 31 December 2026.
6. **The two kinds of progress are mixed.** *(Separated on 31 December 2026.)* Detective rank is counted from practice skills. Knowledge has no record of misconceptions or of how much help was used, only of whether a job was done alone.
7. **Weights differ from the exam.** Software troubleshooting is 23 per cent of Core 2 but 4 of the 36 chapters.
8. **Reliability.** A damaged saved profile is replaced without a backup. There is no setting for text size.

## The book against the official objectives

- All 63 objectives are in the book's own objective map, and its wording agrees with the official lists. No objective is missing.
- The book numbers malware removal in 7 steps and puts three of the official steps inside the fourth. The official list has 10. The content is the same. The game keeps the official 10.
- Some lines get very little room. Folder redirection, for example, has one short passage (vol. 2, p. 395). For these, primary sources such as Microsoft's documentation must be used as well.
- The book also teaches things outside the objectives, such as general advice on careers and older hardware. The game should mark such content as background.

### Statements in the book that the game must not repeat unchecked

| Place | What it says, in short | What we hold | State |
| --- | --- | --- | --- |
| Vol. 1, p. 132 | Supplies give 2.3 V among others | 3.3 V, as on its p. 133 and in the objectives | A misprint |
| Vol. 1, pp. 724-725 | `bootrec` repairs start-up on any current Windows | `/fixmbr` is for MBR disks. On UEFI machines the boot files are rebuilt with [`bcdboot`](https://learn.microsoft.com/en-us/windows-hardware/manufacture/desktop/bcdboot-command-line-options-techref-di) | Case 001 follows this |
| Vol. 1, p. 52 | Dual channel by filling neighbouring slots, right after advising same-coloured slots | The board's manual decides. Common boards with four slots name A2 and B2 | Case 007 has the player read the manual |
| Vol. 1, p. 123 | 80 PLUS Titanium: 90, 92 and 94 per cent at 20, 50 and 100 per cent load | The last two rows look misplaced. No other level is best at full load | To confirm with 80 PLUS. The game gives no figures |
| Vol. 1, p. 367 | Single-mode fibre has less bandwidth than multimode | The other way round over any distance. Its own figures on the same page show the longer reach | Case 005 says nothing about it |
| Vol. 1, p. 375 | A patch panel is a large hub | It only joins cables. It does not repeat a signal to other ports as a hub does | Not used in Case 005 |
| Vol. 1, p. 400 | IMAP, port 143, is a secure protocol | Port 143 starts without encryption. Port 993 is encrypted from the start, and is [the recommended way](https://www.rfc-editor.org/rfc/rfc8314) | Mail reading is not in Case 005 |
| Vol. 1, p. 421 | An IPv4 interface can have only one address | Windows and Linux allow several. One is only the usual case | Case 005 gives one and does not call it a rule |
| Vol. 1, p. 427 | Most VPNs for people at home use IPsec transport mode | Tunnel mode is usual when a gateway leads to a whole network. Transport mode is known from L2TP | To confirm. Case 005 names no mode |
| Vol. 1, p. 445 | For SPF the receiver asks the supposed sending server | It asks the [DNS of the sending domain](https://www.rfc-editor.org/rfc/rfc7208) and compares the list with the address that connected. The book says so itself in the next sentence | Case 005 follows the standard |
| Vol. 1, p. 474 | Legacy and embedded systems are treated as the same | An embedded system is a computer built into a device, and can be brand new | Not used in Case 005 |
| Vol. 1, p. 555 | WPA3 uses AES-GCM | Too simple. WPA3-Personal normally uses AES-CCMP with a new sign-in (SAE), and the 192-bit enterprise mode uses GCMP-256. The second volume says CCMP too (p. 508) | To confirm in the Wi-Fi Alliance documents. Case 004 says only AES |
| Vol. 1, p. 495 | Fourteen channels of 2.4 GHz are defined for the United States | Eleven are in normal use there. [Channel 14](https://en.wikipedia.org/wiki/List_of_WLAN_channels) was for Japan only | Case 004 offers 1, 3, 6, 9 and 11 |
| Vol. 1, p. 497 | Channel bonding also lets 802.11n send on 2.4 and 5 GHz at once and join the two | It joins neighbouring channels of one band, as 20 MHz and 20 MHz make 40. Using two bands at once came with Wi-Fi 7 (multi-link) | Case 004 follows this |
| Vol. 1, p. 502 | With Wi-Fi 6 nobody has to worry about interference any more | It copes better with neighbours. They still share the air | Not used in Case 004 |
| Vol. 1, p. 504 | An access point is a type of switch | It joins radio to cable, and everybody on a channel shares it. A switch gives each port its own way | Case 004 follows this |
| Vol. 1, pp. 514-526 | Satellite means a long delay | True for satellites at 36,000 km. Those at about 550 km [answer far sooner](https://www.lightreading.com/satellite/starlink-smokes-geo-satellite-operators-in-speed-latency-report) | Case 004 offers both kinds |
| Vol. 2, pp. 505-506 | Hide the network name, filter by MAC address, switch off DHCP and change keys every few weeks | These stop guests and not attackers. The name and the addresses can be heard in the air, as the book says itself (vol. 1, p. 757; vol. 2, p. 508) | Case 004 lets the player try the hidden name, and shows the filter as a fault |
| Vol. 2, p. 512 | WPS can help to secure a network, and a little further on, that it opens it to attack | Only the second part holds. WPS makes joining easy. Its PIN can be [guessed in two halves](https://www.kb.cert.org/vuls/id/723755) | Case 004 follows this |
| Vol. 1, p. 764 | The pinwheel is the crash screen of macOS | The pinwheel means that an app is not answering. A system crash restarts the Mac [with a message](https://support.apple.com/guide/mac-help/if-your-mac-restarts-and-a-message-appears-mchlp2890/mac) | An exam question may still use the book's sense |
| Vol. 2, p. 676 | RMM is a Microsoft protocol | RMM is a kind of product for looking after many machines. WinRM is the Microsoft protocol | A slip in the summary |
| Vol. 2, p. 691 | A wrist strap works only while the computer is plugged in and switched off | The objectives ask to disconnect the power before a repair. Joined to the bare metal of the case, person and parts share one charge even when the plug is out | Case 007 pulls the plug first |
| Vol. 2, p. 446 | Shoulder surfing, tailgating and dumpster diving are kinds of phishing | They are kinds of social engineering | A slip in the summary |
| Vol. 2, p. 737 | Monitors can hold a deadly charge | True of old tube monitors | Say which kind |

### A mistake found in the old Case 005

It explained an address that starts with 169.254 by a cable on the floor. With the cable out, Windows reports that the medium is disconnected, and gives no address. The rebuilt case uses a socket that belongs to another network, so that the lamp is lit and nobody answers.

## Three kinds of knowledge

- **Exam:** a line in the official list. It must reach “Independently assessed”.
- **Professional:** what a good technician does although the list does not name it, such as changing one thing at a time. The published objectives say that the six-step troubleshooting method is not tested but matters in the job, so every case uses it.
- **Background:** history, prices, brands. Colour for the story, never required.

## Assumptions and open questions

- The printed page numbers belong to this edition. Another edition will differ.
- “1,240 lines” counts group headings too, so real points are somewhat fewer.
- No outside expert and only one player have tried the game. “Validated” stays empty until that changes.
- CompTIA's website could not be opened from the work machine on the day of the audit. The objectives came from CompTIA's own file server.
