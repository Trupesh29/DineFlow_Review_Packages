# Polling, connections and live events

| Page | Asks for | Expected a minute | Measured a minute | Within 10 % |
|---|---|---|---|---|
| phone, table not opened | GET /guest/tables/:qr | 3 | 2.8 | yes |
| phone, table not opened | GET /guest/menu?qrId=:qr | 1 | 1 | yes |
| phone beside the ordering phone | GET /guest/menu?qrId=:qr | 1 | 1 | yes |
| ordering phone, connected | nothing | 0 | 0 | yes |
| ordering phone, not connected, order waiting | GET /guest/menu?qrId=:qr | 1 | 1 | yes |
| ordering phone, not connected, order waiting | GET /guest/session | 20 | 20 | yes |
| ordering phone, not connected, order waiting | GET /guest/orders | 20 | 20 | yes |
| phone, table not opened, tab hidden | nothing | 0 | 0 | yes |
| waiter, orders, connected | GET /staff/orders?status=PENDING | 15 | 15 | yes |
| waiter, POS, not connected | GET /staff/orders?status=PENDING | 4 | 4 | yes |
| waiter, POS, not connected | GET /service/ready-items | 4 | 4 | yes |
| waiter, POS, not connected | GET /service/requests | 4 | 4 | yes |
| waiter, POS, not connected | GET /staff/floor | 4 | 4 | yes |
| kitchen, not connected | GET /kitchen/stations | 4 | 4 | yes |
| kitchen, not connected | GET /kitchen/stations/:id/tasks | 4 | 4 | yes |
| cashier, not connected | GET /billing/bills | 4 | 4 | yes |
| cashier, not connected | GET /billing/bills/:id | 4 | 4 | yes |
| owner | nothing | 0 | 0 | yes |
| waiter, orders, not connected | GET /staff/orders?status=PENDING | 15 | 15 | yes |
| waiter, orders, not connected | GET /service/ready-items | 4 | 4 | yes |
| waiter, orders, not connected | GET /service/requests | 4 | 4 | yes |
| kitchen, sold-out list open, not connected | GET /kitchen/stations | 4 | 4 | yes |
| kitchen, sold-out list open, not connected | GET /kitchen/stations/:id/tasks | 4 | 4 | yes |
| kitchen, sold-out list open, not connected | GET /kitchen/menu/items | 4 | 4 | yes |
| control: 20 s changed to 5 s | GET /guest/tables/:qr | 3 | 12 | no |
| control: 20 s changed to 5 s | GET /guest/menu?qrId=:qr | 1 | 1 | yes |

The last page is the planted fault NG-16 and must differ. My first expectation for the unconnected inbox (19) was wrong: each answer restarts the 15 s clock, so only the 4 s clock counts. The sealed map says 15.

| Run | Pool waiting, most | Longest wait ms | Oldest event s | Event to screen p95 ms |
|---|---|---|---|---|
| W1-r1 | 92 | 37.1 | 0.16 | 197.7 |
| W1-r2 | 55 | 39.2 | 0.19 | 199.9 |
| W1-r3 | 82 | 57.5 | 0.18 | 231 |
| W2-r1 | 134 | 601.5 | 0.42 | 40185.9 |
| W2-r2 | 123 | 499.2 | 0.32 | 46286.3 |
| W2-r3 | 116 | 391.3 | 0.3 | 25785.6 |
| W2-r4 | 117 | 358.6 | 0.29 | 26186.7 |
| W2-r5 | 123 | 366.9 | 0.14 | 28767 |
| W5 | 60 | 29.9 | 0.23 | 156.3 |
| W6 | 106 | 99.3 | 0.26 | 922.7 |
| W9 | 101 | 49.1 | 0.21 | 226.4 |

| W3 round | Everybody back after ms | Events missed | Requests in the first 10 s |
|---|---|---|---|
| W3-r1 | 4952 | 39 | 176 |
| W3-r2 | 4637 | 51 | 72 |
| W3-r3 | 4980 | 45 | 72 |
| W3-r4 | 4912 | 39 | 339 |
| W3-r5 | 4902 | 52 | 263 |
