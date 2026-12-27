# Real phones

## What is registered

M3-MAN-01 has **16 checks**, not one. The freeze notes shorten this to "M3-PH12"; that is only the check that an old phone shows nothing of either visit.

- **13 need a real phone:** PH01 to PH07, PH09 to PH13, PH15 (your decision D-12).
- **3 may be done by browser automation:** PH08, PH14, PH16.
- Not done means **NOT_TESTED**. A desktop result never counts.
- **HTTPS is required.**

The phone test of 23 December cannot be reused: phones came in another way then.

## Where the app works today

| Address | Guest | Staff | Why |
|---|---|---|---|
| `http://127.0.0.1` | all | all | Browsers trust it. Computer only |
| `http://` in the Wi-Fi | Browsing only | POS and sign-out tested; payments, opening tables and accepting do not work | `crypto.randomUUID` is missing (CP12-F-03) |
| `https://` in the Wi-Fi | all, to be shown | all, to be shown | Secure cookies need it (CP12-F-04) |

**Finding M3G-N-01:** the HTTPS proxy template in the repository has **no route for live updates**. It was made for a sign-in test. Phones behind it would get no live changes, and PH07 and PH13 would fail for a wrong reason. The production file has the route, but no HTTPS. So the phone test needs its own small HTTPS gateway, as in R04. The app needs no change.

## Set-up

```
phone and tablet  --Wi-Fi-->  computer, one HTTPS port
                                gateway: pages, API, live updates
                                API (production mode), 127.0.0.1 only
                                own PostgreSQL, 127.0.0.1 only
```

- Throw-away database with Ramanam's dishes. No real orders, no real payments.
- New passwords for the day. The old demo passwords are treated as known to others.
- One port, one private network, no internet access from outside, off after the test.
- QR codes come from the owner's page and carry the "test only" mark.
- The computer's address changes with the Wi-Fi. It is read on the day, never written into a file.

**Certificate**

| Way | Good | Bad |
|---|---|---|
| A. Self-signed, accept the warning | Nothing to install. Worked on Android in R04 | iPhones may refuse the live connection (assumption, not tested). The app then has no second way: its library tries only the first kind of connection |
| **B. Own test authority, installed on test phones, removed afterwards** | Nearest to reality | You install it by hand; only on phones that hold nothing important |
| C. Tunnel through the internet | Easy | Opens the computer to the outside. **Not proposed** |

**Recommendation:** A for Android, B if an iPhone takes part.

## What only you can do

1. Provide phones, and scan and tap.
2. Choose the Wi-Fi, or use a hotspot.
3. Allow the one port in the Windows firewall for private networks, and remove it afterwards. I do not change the firewall.
4. Install and remove the certificate, if way B.
5. Confirm each result.

## Devices

| | Least | Better |
|---|---|---|
| Phones for one table | 2 | 2 different systems |
| Android with Chrome | 1 | 2 |
| iPhone with Safari | 0, then Safari stays NOT_TESTED | 1 |
| Firefox | 0, then NOT_TESTED | 1 |
| Tablet for staff | 0, computer instead | 1 |

One phone in two browsers is **not** two devices. PH04, PH05 and PH12 need two.

## Checklist

About 60 to 90 minutes. Phone A and phone B, table T3, staff on the computer or tablet.

| Step | Do | Must happen | Check |
|---|---|---|---|
| 1 | A scans the printed T3 code; table closed | T3 opens over HTTPS, menu, no ordering | PH01, PH02 |
| 2 | Waiter opens T3; A only waits | Within 20 s A offers Start Ordering | PH03 |
| 3 | A presses Start Ordering | Works at once, no waiter needed | PH03 |
| 4 | B scans T3 | Menu only | PH04 |
| 5 | A orders two dishes, one with a note, reads the allergy hint | Waits for staff; kitchen sees nothing yet | PH06, PH07 |
| 6 | Waiter accepts, kitchen starts, ready, served | Note in the kitchen as typed. A follows each step | PH06, PH07 |
| 7 | Owner changes a price and marks a dish sold out while A has both in the cart | A sees both and accepts the price by hand | extra |
| 8 | A asks for water | Waiter sees it, completes it | PH08 |
| 9 | A turns off Wi-Fi for 60 s; kitchen changes a dish; A returns | Right without reload | PH13 |
| 10 | The gateway drops the answer of one order | One order | PH14 |
| 11 | Same again; A closes the browser, opens it and changes the cart | The earlier order is explained first | PH15 |
| 12 | Waiter releases A | A loses access at once; B starts | PH05 |
| 13 | A goes offline before the release and returns after it | Nothing private on A | PH05, PH12 |
| 14 | B asks for the bill; cashier takes cash | B sees paid and the receipt | PH09, PH10 |
| 15 | Cashier presses twice | One payment | PH16 |
| 16 | Close, clean, open T3 again; B looks | B's access has ended | PH10, PH12 |
| 17 | A scans the same code, starts | Empty cart, no old order | PH11 |
| 18 | B still open, back button, reload | Nothing of either visit | PH12 |
| 19 | UPI at table T1, card at table T2 | One receipt each; nothing real is charged | PH09 |
| 20 | Tablet: two POS tabs, two tables | Carts stay apart | extra |
| 21 | Tablet without Wi-Fi: sign out, reload | Stays locked, "try again" | extra |

## What is written down for each step

Device, system and version, browser and version, address, time, run number, expected, seen, picture, server log lines without secrets, database state, your confirmation, failure, cleanup.

Three kinds of proof stay apart: **seen by you**, **in the database**, **in a picture**. The reviewer can check the last two alone. For the first they must watch or repeat.

## If something is missing

| Missing | Effect | Choice for you |
|---|---|---|
| Any phone | 13 checks NOT_TESTED. The registry allows reporting this, but D-12 calls them mandatory | Wait, or accept the gap in writing |
| Second phone | PH04, PH05, PH12 NOT_TESTED | Borrow one |
| iPhone | Safari NOT_TESTED | Accept or borrow |
| Port cannot be opened | As without phones | Hotspot, other computer |
