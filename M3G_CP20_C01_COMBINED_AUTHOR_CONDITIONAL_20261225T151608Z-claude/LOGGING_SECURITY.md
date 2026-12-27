# Error log

- One line `api.unexpected_error` for each answer of 500 or above: request id, method, route pattern, reason from a fixed list, error class and code, up to five places in our own code.
- Never: the text of the error, address, query, body, cookie, names or notes. Tested with planted secrets.
- Refusals (4xx) write nothing. A log that cannot be written does not change the answer.
- In the gate: 55 and 578 failed requests, 55 and 578 lines.

Example, request id removed:

```json
{"level":"error","event":"api.unexpected_error","method":"POST","route":"/api/v1/guest/orders","statusCode":503,"reason":"DB_LOCK_TIMEOUT","errorCode":"55P03","errorName":"PrismaClientKnownRequestError","at":["anonymous modules/orders/orders.service.js:202"]}
```
