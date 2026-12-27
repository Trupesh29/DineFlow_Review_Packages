# Staff POS notes (M3-NOTE-02)

## Already there, unchanged

| Part | Where |
|---|---|
| Request field `instructions`, 240 characters, optional | `packages/contracts/src/orders/index.ts`, `orderLineInputSchema` |
| One rule for guest and POS: `normalizeNote` | Same file. Blanks of any kind become one space; control characters (also NUL) and direction overrides go; joiners stay; nothing visible means no note |
| Applied on the server after the request hash is made | `menu-quotation.service.ts` |
| Stored on the line, shown to the assigned station, waiter inbox and serving list as text | Kitchen, inbox and serving screens |
| Withheld from guests | `orders.service.ts`, `getGuestOrders`, for POS orders |
| No price effect | Quotation never reads the note |

**So the server needs no change.** Only the staff field is missing. A note belongs to one line, not to the whole order; the registry and the schema agree, so no question is open.

## Proposed screen

- **Fast entry stays one press.** Each cart line gets "Add note". It opens a text field under the line, labelled "Note for (dish)".
- The note is taken over when the field is left or Enter is pressed. Pressing Confirm leaves the field first, so typed text is never lost.
- Notice under the field, linked for screen readers. Proposed words (OD-E5): "A note is a request to the kitchen, not an allergy guarantee. If the guest has an allergy, speak to the kitchen before you send."
- The field stops at 240, counted as the server counts (UTF-16 units; most emoji count as two or more).

## Lines

| Action | Result |
|---|---|
| Same dish again | Joins the line **without** a note |
| Two different notes | Two lines, two tickets |
| Note changed to one that another line has | The two lines join, at most 20 |
| Two notes that differ only in blanks | Same line |
| Note removed | Joins the plain line |

The line key becomes dish, portion, options and clean note, as on the guest page (`cartStore.ts`, `buildCartLineKey`).

## Compatibility that must hold

1. **A line without a note must be sent without the field**, not with `null`. The attempt record compares the exact request, and the server hashes it. A `null` would turn a repeat of an order sent before the update into 409.
2. With a note, the field goes last in the line. The existing order of fields stays.
3. Old stored notes are never rewritten.

## Privacy

| Reader | Sees the staff note |
|---|---|
| Assigned station, waiters, manager, owner | Yes |
| Cook of another station | No |
| Cashier's bill, receipt | No, as today |
| Guest | No, as accepted in M3D |
| Socket events, audit entries | No; they carry ids only |

The stored answer of the idempotency record contains the order with its note, as for guests today. On the device, a note stays in the cart until it is sent, discarded or the person signs out, and in an unanswered attempt until that is settled. The warning about another person's attempt keeps showing dish names only.
