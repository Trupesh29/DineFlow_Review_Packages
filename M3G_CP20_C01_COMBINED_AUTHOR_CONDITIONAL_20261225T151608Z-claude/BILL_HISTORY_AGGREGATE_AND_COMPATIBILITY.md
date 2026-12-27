# Bills in pages

- `view=active`: up to 200, then "Load more open bills". `view=history`: 50 at a time, "Load older bills". Order: last change, then id.
- **Totals** come from the database (`sum` and `count` in paise). Equal to the old sum row by row, with reversed, uncertain and failed payments.
- **The page no longer adds up "collected" itself.** A planted fault with the old way shows the wrong amount and is caught.
- **Bills that change while someone pages:** none twice, none lost after the reload that the event causes. The changed bill moves to the front.
- **Old pages (your decisions):** the old request is complete up to 200 settled bills. Above that: 409, "Please reload the page". The first limit, 50, would have made an existing access test fail, because the test files share one database.
- A wrong `status` now gets 400. It was a 500.
- No index, no migration. Size and query plan with 9,000 to 50,000 bills: **NOT_RUN**.
- An old page in a real browser against the new server: **NOT_RUN**.
