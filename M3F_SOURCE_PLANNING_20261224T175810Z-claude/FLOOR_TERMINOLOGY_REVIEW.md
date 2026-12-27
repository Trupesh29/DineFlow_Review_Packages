# Floor text (C06-F-06)

**The state means: no phone holds the table.** It is not a pending check; that way of admission was retired in M3B and M3C.

| State | When | Words |
|---|---|---|
| NONE | No phone claimed yet, or the last one was released | "Not yet verified" → **"No phone yet"** |
| APPROVED | A phone may order | "Ordering phone active", unchanged |
| EXPIRED | Its time is over, it still blocks the table | "Phone expired, waiting for release", unchanged |
| PROVISIONAL | Old way of admission; only test code can still make one | Shown as the raw word; no change proposed |
| Closed visit | No visit, no line | Unchanged |

After a release "yet" is slightly off, but the meaning is right and you approved these words. "No phone" would fit both.

**Change:** `WaiterFloorPanel.tsx:13`, one line. One screen, seen by waiter, manager and owner on the waiter page. No button, status, API field or permission depends on it.

**Tests that expect the old words, six places:** `ReleasePhoneForm.test.tsx:84`; `release-phone.spec.ts:179, 187`; `staff-sync.spec.ts:130, 175, 193`. Only the words change; what they prove stays.

Risk **R3**, copy only.
