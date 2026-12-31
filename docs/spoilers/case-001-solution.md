# Case 001: reference solution

**This page gives the whole case away.** It is written for a reviewer. No outside expert has signed it off.

## What happened

Tamsin Orrell shut her workstation down at 18:02 on Thursday 12 November and left on a planned trip. Corin Vance's badge entered at 23:28 and left at 00:03. Between 23:36 and 23:57 somebody started the workstation from a USB stick, switched the firmware from UEFI to Legacy, and deleted the boot configuration store from the EFI system partition.

The stick ran Linux, which set the hardware clock to UTC. Greywater is one hour ahead of UTC, so firmware log entries from 414 onwards read one hour early. That is why the log seems to run backwards from 23:37 to 22:55, and why Vance can claim that the change came before he arrived.

## The two faults

1. The firmware is set to Legacy only, and the disk uses GPT. The message is "No bootable device found".
2. The boot configuration store is missing. This shows only after the first fault is put right, as error `0xc000000f`.

## The repair, on a clone

1. Attach the original through the write blocker. Image it, then compare SHA-256 values.
2. Write the image to the spare drive and fit that drive in the workstation.
3. Set the firmware to UEFI and save.
4. Start from the recovery stick and run:

```
diskpart
list volume
select volume 1
assign letter=S
exit
bcdboot C:\Windows /s S: /f UEFI
```

5. Remove the stick and power on. Windows starts.

## The report

These citations are accepted at every difficulty level. Other sets also work.

| Section | Conclusion | Evidence |
| --- | --- | --- |
| Why it would not start | Legacy boot on a GPT disk, and a missing boot configuration store | The clone starts. Boot mode is Legacy only. The boot store is missing |
| Accident or design | Somebody changed it on purpose | Firmware event log. Windows log for Thursday. A deleted boot store |
| When it happened | Thursday, 23:36 to 23:57 | Firmware event log. Firmware clock is one hour slow |
| Who had the opportunity | Corin Vance | Courier door register. Firmware event log. Firmware clock is one hour slow. Achterberg's switch session |
| What the witnesses said | "Nobody has touched it since" and Vance's "I left at seven" are untrue | Courier door register. Two power-ons nobody mentioned |
| Where Orrell is | On a planned journey, with her safe arrival not yet confirmed | Orrell planned to go. Courier door register |
| What the Courier should do | Set a firmware password and block USB start-up, restore UEFI and Secure Boot, keep the original sealed. A backup and encryption are also accepted | No firmware password. Boot mode is Legacy only. Orrell's files are intact |

## The limits of the proof

The register records a badge, not a person. It shows opportunity, and a player who claims more is challenged by the Courier's counsel.

## Explanations the evidence rules out

| Explanation | What rules it out |
| --- | --- |
| The drive failed | Its health record is good, and a clone of its contents shows the same faults |
| The CMOS battery ran down | It reads 3.02 V, and the settings that changed were changed one by one |
| Wednesday's firmware update | Windows started and shut down normally on Thursday |
| The cleaner unplugged the strip | The machine was already shut down |
| Achterberg's visit | He left at 23:06, before the session began. At the wrong time the log shows, a switch session has him in the basement |
| Orrell did it | She left at 18:05 and did not return |
