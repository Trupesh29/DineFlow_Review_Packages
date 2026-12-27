# Risk and scope

Changed: operations app, tests, the test list in `apps/api/package.json` and the gate registry. Unchanged: API code, contracts, schema, migrations, dependencies, guest app.

**Start condition not met:** free memory was 1.5 GB at the start of the combined run, below the planned 2 GB. Heavy steps ran one after another, with two light browser lanes at most, no timeout was raised, and the gate started at 2.0 GB.

Not run: Firefox, Safari, real tablets, full M1 and M2 gates, load, real cutover. Deferred as approved: M3F R04F-A13, F-NEW-08, C06-F-06; M3G RAM-UPG-F01, M3-G-REG-04, load and polling, M3-PH12, D-C02, C06-F-03; M4 G05-REQ-11; CP03-F-03 and Q01; G03, G06; C08-F-01, C09-F-01.
