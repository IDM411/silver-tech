# Reference solution to Case 002, The Second Doorman

**This gives the whole case away.**

- A travel router was hidden under the front desk and connected to switch port 7 at 14:12 on Wednesday 18 November. It acts as a second (rogue) DHCP server and gives its own address, 192.168.10.2, as gateway and DNS server.
- The front desk computer is switched off at night, so it asks for a new address each morning and takes the first offer. The back office computer stays on and keeps renewing with the real router, 192.168.10.1.
- The box's DNS answers `records.greywater.example` with its own address and shows a copied sign-in page. The browser warns, because the certificate has the wrong name.
- Idris Cole clicked past the warning on Thursday and typed a password. It was used from outside at 23:12 that night to open the 1987 harbour wall survey.
- A visitor who signed as A. Sill was in the building from 14:05 to 14:20. That is opportunity. It proves neither his name nor his hand.

## Order of work

1. Open the website on both computers. Run `ipconfig /all` and `nslookup records.greywater.example` on both.
2. On the front desk computer: `ping 203.0.113.40`, `tracert -d 203.0.113.40`, `arp -a`.
3. Get Achterberg's notes and the port log. On the map, look at the switch, follow port 7 and read the label.
4. Unplug the box. Then `ipconfig /release` and `ipconfig /renew` on the front desk computer, and open the website.
5. Show Idris the warning. Ask for the sign-in record and the visitors' book.

## Report

| Part | Answer | Proof that is enough |
| --- | --- | --- |
| Cause | A second DHCP server | Front desk settings, hidden box, front desk works again |
| Harm | One password, used from outside | Idris's admission or the false address, sign-in record |
| When | Wednesday, 14:12 | Port log, hidden box |
| Who | A visitor had the opportunity, name not confirmed | Visitors' book, port log |
| Remedy | Change the password, keep the box, switch off unused ports | Sign-in record, port log or box |
