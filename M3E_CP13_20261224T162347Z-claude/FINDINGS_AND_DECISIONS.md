# Findings and decisions

| Id | Finding | State |
|---|---|---|
| CP13-F-01 | The browser test `@lost` failed in two of its first four runs. Cause measured (`evidence/failed/paused-request.json`): a request held by a Playwright route reaches the server when its tab closes, 20 of 20. The product was right. | Test corrected: the page itself holds the request. Eight clean runs of it since then |
| CP13-F-02 | Two of my expectations in the new server test were wrong: a waiter may not close an unpaid visit (403), and a checkout that arrives after the order begins normally with the order on the bill (201). | Tests corrected, failed runs kept in `evidence/failed` |
| CP13-F-03 | In some rounds the second tab sees the record first and repeats it with the same key. Then two requests reach the server and one order exists. That is intended. | No change |
