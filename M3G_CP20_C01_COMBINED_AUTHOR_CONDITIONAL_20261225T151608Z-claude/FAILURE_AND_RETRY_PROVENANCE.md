# What failed on the way

| What | Then |
|---|---|
| Third 60-order probe | **Not repeated. Stop** |
| Existing access test got "please reload" | Asked you; limit 200 |
| My query rules refused a missing field | Rules simplified (`evidence/B/green-1`, `green-2`) |
| My test for "collected" missed the planted fault | The pretend server now answers later; fault caught |
| My clean-up in the bill test hit a rule of the database | Order corrected (`evidence/B/green-5`, `green-6`) |
| Planted faults that make the tests run for ever | Counted as caught. Leftover processes of mine were stopped |
| `clear` in the reload helper had no effect of its own | Removed |

No test was weakened, no time limit raised.
