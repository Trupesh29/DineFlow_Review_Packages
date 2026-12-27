# bash db-inventory.sh  Counts only, inside READ ONLY transactions on sessions that default to read only. No order content, no secret.
q() { docker exec -i -e PGOPTIONS='-c default_transaction_read_only=on -c statement_timeout=5000 -c lock_timeout=1000' $1 psql -U $2 -d $3 -X -q -t -A -v ON_ERROR_STOP=1 <<SQL
BEGIN TRANSACTION READ ONLY;
SELECT '$3 read_only=' || current_setting('transaction_read_only') || ' server=' || current_setting('server_version') || ' isolation=' || current_setting('transaction_isolation');
SELECT '$3 sequences ' || count(*) || ', order_display_number_seq ' || count(*) FILTER (WHERE sequencename = 'order_display_number_seq') FROM pg_sequences;
SELECT to_regclass('orders') IS NOT NULL AS has_orders \gset
\if :has_orders
SELECT '$3 orders ' || count(*) || ', old form ' || count(*) FILTER (WHERE display_number ~ '^ORD-[0-9]{6}-[0-9]{3}\$') || ', new form ' || count(*) FILTER (WHERE display_number ~ '^ORD-[0-9]{6,}\$') FROM orders;
SELECT '$3 restaurants ' || count(*) FROM restaurants;
SELECT '$3 migrations finished ' || count(*) FILTER (WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL) || ' of ' || count(*) FROM _prisma_migrations;
SELECT '$3 role super=' || rolsuper || ' owns_orders=' || (SELECT pg_get_userbyid(relowner) = current_user FROM pg_class WHERE oid = 'orders'::regclass) FROM pg_roles WHERE rolname = current_user;
\else
\echo $3 has no orders table
\endif
ROLLBACK;
SQL
}
r=0; q dineflow-postgres-dev dineflow dineflow_ramanam || r=1; q dineflow-postgres-dev dineflow dineflow_dev || r=1; q dineflow-postgres-test dineflow_test dineflow_test || r=1; exit $r
