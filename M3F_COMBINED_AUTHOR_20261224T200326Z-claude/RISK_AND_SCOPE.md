# Risk and scope

**Not run:** full M1 and M2 gates (M3G, as decided), load, real devices, Firefox, Safari, real cutover. Only sign-out and staff orders were run on a plain HTTP address; payments cannot be taken there (CP12-F-03).

**Start condition:** free memory was between 0.9 and 2.2 GB, often below the preferred 2 GB. Heavy steps ran one after another; no timeout was raised.

**Residual:** while the server cannot be reached, a browser with an open sign-out shows nothing else. A browser that refuses all storage signs out on every load.

Old M3E pages do not know the sign-out note. As before, all staff pages must be reloaded at the update (CP12-L-01).
