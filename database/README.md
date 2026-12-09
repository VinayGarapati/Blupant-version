# Blupant Database Initialization

MongoDB runs as a pinned Community Edition single-node replica set (`rs0`) inside the private Docker network so that multi-document Mongoose transactions work locally (for atomic provider job acceptance, equipment inventory reservation, payment verification, and ledger entries).

## Automated Setup in Docker Compose
1. `mongodb` starts with `--replSet rs0 --keyFile /etc/mongo-keyfile --bind_all` and authentication enabled.
2. `mongo-init` waits for `mongodb` readiness, runs `rs.initiate(...)` if not already initiated, waits for `PRIMARY` election, and triggers the idempotent backend seed (`npm run seed`).
3. Existing data in the persistent `blupant_mongo_data` volume is preserved across container restarts. Resetting demo data requires an explicit `docker compose exec backend npm run seed:reset`.

