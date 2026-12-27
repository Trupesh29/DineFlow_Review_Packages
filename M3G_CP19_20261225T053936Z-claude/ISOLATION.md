# Keeping the gates away from the protected servers

`tools/adapter.cjs` is loaded into every Node program of a gate. `tools/policy.cjs` decides; whatever it does not know is refused.

| Asked for | Gets |
|---|---|
| Port 5435, port 5433 | Two servers of this run |
| Port 5434 | Refused |
| Docker commands on the test or M1A server | The same on the own server |
| Reading a protected database | The real one, read-only by force |
| `docker compose up` | An answer, after a look that the servers run |
| Opening a port to the network | 127.0.0.1 only |
| Removing something | Only with this run's label |

**Five servers, five identities** (`evidence/isolation/wiring-test.json`). During all runs the adapter refused nothing but the three names of its own first version.

Forbidden commands were judged as data only. They were never sent, not even to a stub: the tool I work in had rightly refused that design.
