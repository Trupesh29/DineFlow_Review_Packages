# Polling, events and limits

From the source. Numbers with "estimate" are calculations, not measurements.

## Polling

| Who and when | Asks for | Every | Requests a minute |
|---|---|---|---|
| Phone, table not opened yet | Table | 20 s | 3 |
| same | Menu | 60 s | 1 |
| Phone, visit open, not the ordering phone | Menu | 60 s | 1 |
| Ordering phone, connected | nothing | | 0 |
| Ordering phone, not connected | Menu | 60 s | 1 |
| same, with an order waiting for staff | Access and orders | 3 s | 40 more |
| Any hidden tab | nothing | | 0 |
| **Waiter, order inbox open, connected or not** | **Order lists** | **4 s** | **15 for each list on screen** |
| Waiter, not connected | Orders, ready dishes, requests | 15 s | 12 |
| Waiter, POS, not connected | Floor | 15 s | 4 |
| Kitchen, not connected | Stations, tasks; sold-out list if open | 15 s | 8, or 12 |
| Cashier, not connected | Bills, open bill | 15 s | 8 |
| Owner, manager | nothing | | 0 |

No interval has a random part. The clocks start when each page is opened, so they spread by themselves, except after a common reconnect.

## Finding: the order inbox (M3G-N-02)

All other staff screens stop asking when the live connection works. The order inbox does not. It asks every 4 seconds for every order list on screen, and each unverified order adds one. Every read also opens a writing transaction, because reading is one of the ways old pending orders expire.

**Not harmful as far as the source shows, and old:** it is from M2. Simply stopping it could leave an expired order on screen. So: measure first, change nothing now.

## What one event causes

| Event | Phone of that visit | Each waiter | Cashier | Kitchen |
|---|---|---|---|---|
| Order sent, accepted, refused | 3 reads | 2 to 4 | 2 | 2 at the stations concerned, when accepted |
| Dish started, ready, served | 3 | 1 to 2 | 2 | 1 to 2 |
| Service request | 2 | 2 | 2 | 0 |
| Bill | 2 to 3 | 1 | 2 | 0 |
| **Price or sold out** | **Menu, and price of an open cart: on every ordering phone** | 1 to 2 in POS | 0 | 1 if the list is open |
| Reconnect | 5 to 6 | 3 to 5 | 2 | 2 to 3 |

**Estimate for normal service:** 11 orders a minute, about eight events each, 15 to 20 reads an event: 1,300 to 1,800 requests a minute. All polling together is about 200. **Events, not polling, make the load.**

## Server limits

| Limit | Value | Reached when |
|---|---|---|
| Database connections of the API | 10 (driver default) | One floor view uses up to 5 at once |
| Wait for a connection | 3 s, then an error | More work than 10 connections do in 3 s |
| Transaction | 10 s to begin, 15 s to end | |
| Event sender | Every 250 ms, 20 events a pass, one at a time | About 80 events a second if nothing wakes it earlier (estimate) |
| Sending attempts | 5, then the event is marked failed | |
| Sign-ins for each address | 30 a minute | |
| Guest starts for each address | 40 a minute, fixed | See below |
| Start Ordering for each table | 10 a minute | |
| Menu | 106 dishes, read whole, no memory between requests | Every phone at once after a price change |

## Assumptions to test, not findings

| Id | Assumption | Test |
|---|---|---|
| H1 | More than 10 slow requests at once give errors after 3 s, also for people not involved | W8 |
| H2 | A price change with 40 carts open is the hardest second of the day | W2 |
| H3 | When the network returns, all phones ask within a few seconds, about 500 to 600 requests for 100 phones | W3 |
| H4 | Coming back to a tab asks twice: once by the page, once by the library | Polling measurement |
| H5 | If the server refuses, nobody asks faster | W3 with refusals |

## Two more observations

- **M3G-N-03, P4, hosting:** behind one shared internet address, the 41st phone in a minute is refused for up to a minute. With eight tables this is far away. It belongs to the hosting decision G03/G06.
- **M3G-N-04, P3, observation:** when something unexpected fails, the guest gets a clean error with a number, but the server writes no cause. In load tests I must catch causes outside the product. A log line would be a small product change and needs your approval.
