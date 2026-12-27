# Infrastructure and reproducibility audit

The root manifest pins pnpm 11.29.1 and Node range `>=24.13.1 <25`; current host is 24.13.1. The reported 24.24.0 container application run was not independently repeated. Compose uses `postgres:17-alpine` by mutable tag; there is no digest pin in `compose.yaml`. The same-origin Nginx configuration has explicit API, socket, ops, and guest locations. This is a viable local deployment shape but live behavior is unverified.

Docker returned `permission denied while trying to connect to the docker API at npipe:////./pipe/dockerDesktopLinuxEngine`. Thus container names, volumes, migration state, isolated frozen-lockfile install, and proxy behavior are not verified. A CI workflow's presence is not proof of a remote successful run. No dependency upgrades or remote actions were performed.
