# Findings and decisions

| Id | State |
|---|---|
| M3F-N-02, P1 | Reproduced, corrected |
| M3F-N-01, P2 | Reproduced, corrected |
| M3F-N-03, P3 | Corrected |
| R04F-A13 | Reproduced, corrected |
| M3F-N-07, P4, new | The check for an unanswered staff order says "not received" for any visit, also of another restaurant. It tells nothing and changes nothing there. No action proposed |
| CP12-F-03 | Seen again: the cashier cannot take payments on plain HTTP |

## One difference from the independent blueprint

It proposed "Back to work" when the server says that the sign-in still exists. **I left it out.** Anybody holding the tablet could press it. Your order asks for a locked state with Try again, and that is what it does.

## Correction of a CP16 control

My tool for broken builds restored a file wrongly when it had been changed twice. After the last CP16 build the lab copy was therefore not clean, and the unit control for MF-23 ran on it. The CP16 package is sealed and stays. **The control was repeated here on a clean lab and is caught by the same test.** The candidate itself was never touched by the lab.

The tool had written "restored: false", and I had overlooked it. It now stops.

## Thrown away and kept

Two complete control runs, because the lab was not green before them. The server controls in them are valid: their three files were green in the lab first.
