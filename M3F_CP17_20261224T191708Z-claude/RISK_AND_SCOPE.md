# Risk and scope

Risk R1. Operations app and one method of the API client. No server change.

- While the server cannot be reached, nobody can work on that browser. That is intended.
- If a browser refuses every kind of storage, the note lives only in the page; the page says so. When storage cannot even be read, the page signs out first.
- The server ends a sign-in by itself after eight hours, as before.
- Two people in two browsers do not affect each other.

Tested in Chromium only.
