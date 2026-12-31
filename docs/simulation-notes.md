# Simulation notes

What the simulated tools do, where that comes from, and where they are simpler than real ones. This page contains mild spoilers for Case 001.

"Documented" means the vendor or project page was read while the case was being made. "From general knowledge" means it has not been compared with a source or with real hardware, so a reviewer should look there first.

## Documented

| Behaviour | Source |
| --- | --- |
| `bcdboot` copies boot files from a Windows folder to the system partition and creates a new boot configuration store | [Microsoft: BCDBoot options](https://learn.microsoft.com/en-us/windows-hardware/manufacture/desktop/bcdboot-command-line-options-techref-di?view=windows-11) |
| `/f` accepts UEFI, BIOS or ALL. Without it the type follows the system. `/f` must be used with `/s` | Same page |
| Linux can copy its system time to the hardware clock every 11 minutes while it is synchronised, typically by NTP | [hwclock(8)](https://man7.org/linux/man-pages/man8/hwclock.8.html) |
| Linux works best with the hardware clock in UTC. Local time is supported mainly for sharing a machine with Windows | Same page |

## From general knowledge

- Legacy firmware does not start a GPT Windows disk that was installed for UEFI.
- Error `0xc000000f` appears when the Windows boot manager cannot read its configuration store.
- A FAT directory entry for a deleted file loses its first character, and access times are kept as a date only.
- A file system mounted read-write can change even when no file is saved, which is why the case uses a write blocker and a hash.
- `bootrec /fixboot` often answers "Access is denied" on UEFI systems, and `/rebuildbcd` can fail with "The requested system device cannot be found".
- A healthy CMOS coin cell reads about 3 V.
- The layout and wording of the output from `smartctl`, `fdisk`, `fls`, `evtxexport` and `diskpart`.

## Simplified on purpose

- The firmware, its event log and the make of the workstation are invented. Many office boards keep an event log, but few record this much detail.
- Commands take a few minutes of case time instead of their real duration.
- Only the options that `help` lists are understood. Others are refused and never given an invented result.
- Commands that would erase the evidence are stopped by a character, not carried out.
- After `/f` without `/s`, the refusal is in our own words and not in Microsoft's.

## The office network in Case 002

`src/sim/net.ts` models two Windows computers, a router, a switch and one unknown device. It is a small set of rules and does not send packets.

- `ipconfig` (with `/all`, `/release`, `/renew`, `/flushdns`), `ping`, `nslookup`, `tracert`, `arp -a` and `hostname` give the parts of the real output that matter. Other options are refused, and the refusal says which ones exist here.
- A lease that is still held is renewed with the server that gave it. A computer without a lease takes the first offer, and here the unknown device always answers first. On a real network this is a race, and the result can change from one day to the next.
- The unknown device passes other traffic on, so the internet still works through it.
- Real browsers behave differently for sites that force secure connections. Some would not let anybody past the warning. The case assumes a site that does not do this.
- Windows normally clears its store of looked-up names when its address changes, so the case does not need `/flushdns`.
- Addresses outside the building come from ranges reserved for documentation (RFC 5737), hardware addresses from the documentation range in RFC 7042, and names from `.example`.
