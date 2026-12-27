# bash t3-batch.sh <n> <runs>  T3 <runs> times by the repository's own command, companion load beside it from the moment the API runtime is ready.
T=$(cd "$(dirname "$0")" && pwd -W); P=$(dirname $T); N=$1; L=$(printf 'T3,%.0s' $(seq $2)); L=${L%,}; export CAPTURE_LOG=$P/evidence/t3/fetch-$N.jsonl EXTRA="--require=$T/capture.cjs"; STOP=$P/evidence/t3/stop-$N; rm -f $STOP
(for i in $(seq 300); do grep -q "Prepared dineflow" $P/evidence/gates/t3-$N/console.log 2>/dev/null && break; sleep 1; done; cd $T; M3B_ROOT=$M3B_ROOT CAPTURE_LOG= node companions.mjs $STOP) & C=$!
bash $T/gate.sh t3-$N node scripts/verification/m2g/verify-m2g-scenario.mjs --scenario $L; e=$?; touch $STOP; wait $C; grep -c "T3 Evidence.*PASS" $P/evidence/gates/t3-$N/console.log; exit $e
