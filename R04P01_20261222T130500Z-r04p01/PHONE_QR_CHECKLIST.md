# Physical Phone & QR Test Checklist (NOT PERFORMED)

> **Status:** **NOT PERFORMED** during R04-P01 preparation. By default, the R04 audit environment is bound strictly to loopback (`127.0.0.1:8090`) with no LAN exposure, firewall changes, or public tunnels.

## Safe Owner-Approved Private LAN Prerequisites (If Owner Chooses to Test on Phone)
1. **Confirm Private Network:** Ensure host PC and phone are on the same trusted private Wi-Fi/LAN (never public Wi-Fi, never a public tunnel without explicit approval).
2. **Determine Host LAN IPv4:** Run `ipconfig` in PowerShell and note the private LAN IPv4 (e.g., `192.168.x.x`).
3. **Re-bind Audit Nginx & Update CORS (Owner Action Required):**
   - Stop `dineflow-r04-nginx-20261222t1305` and restart it bound to `<LAN_IP>:8090:80` (do NOT bind `0.0.0.0` unless intended).
   - Update `CORS_ORIGINS` in `F:\DineFlow-Audit-Runtime\R04P01_20261222T130500Z-r04p01\audit.env` to include `http://<LAN_IP>:8090` and restart `start-api.mjs`.
4. **Windows Firewall:** Only if needed and owner-approved, temporarily allow inbound TCP `8090` on Private profile only; remove the rule after testing.
5. **QR Target for Phone:** Generate/open `http://<LAN_IP>:8090/guest/table/tbl_-U-3ydQOOtr8gPvA` (T1) or `tbl_-6jel_TxpyV3egei` (T7).
6. **Verify Current Admission Flow:** Confirm phone lands in `PROVISIONAL` state after initial order, Waiter approves on desktop/tablet, and phone auto-promotes to `APPROVED`.
