# bash counted.sh "<kind> <round>" ...   Counted runs, one after another: preflight, whole workload, books, leftovers. Ends at the first essential failure.
cd "$(dirname "$0")"; T=$(pwd -W); P=$(dirname $T); unset DEV FAST GW_FAULT DEAF; source load-env.sh; L=$P/evidence/load/execution.jsonl
for a in "$@"; do set -- $a; id=$1-r$2; case $1 in W0|W4|W5|W6|W9|POLL|W2PAY|FLOOD|FLOODHELD|STAFFHELD|MIXEDHELD|HANGUPHELD|MULTIHELD) id=$1;; esac
 [ -e $P/evidence/load/$id/report.json ] && { echo "$id has already run"; exit 9; }; [ -e $P/evidence/watchdog/LATCH.json ] && { echo "stopped: LATCH"; exit 8; }
 [ "$(node digest.mjs $GATE_ROOT --tracked)" = "$(cat $P/evidence/candidate-digest.txt)" ] && [ -z "$(git -C $GATE_ROOT status --porcelain | grep -v "^??")" ] || { echo "candidate changed"; exit 7; }
 [ "$(docker inspect -f '{{index .Config.Labels "dineflow.m3g.run"}}' $GATE_TEST)" = "$GATE_RUN" ] || { echo "not the own server"; exit 6; }
 box="$(docker inspect -f '{{.HostConfig.CpusetCpus}}|{{.HostConfig.NanoCpus}}|{{.HostConfig.Memory}}' $GATE_TEST)"; case $box in \|0\|*) ;; *) echo "processors limited: $box"; exit 5;; esac
 before=$(docker ps -a --format '{{.Names}} {{.State}}' | sort | sha256sum | cut -c1-16); s=$(date -u +%FT%TZ); real=; case $1 in W1|W2PAY) real=1;; esac
 REAL=$real node watchdog.mjs $id load/run.mjs $1 $2 > $P/evidence/load/$id.log 2>&1; x=$?; e=$(date -u +%FT%TZ)
 node load/oracle.mjs $id > $P/evidence/load/$id.books.log 2>&1; b=$?; after=$(docker ps -a --format '{{.Names}} {{.State}}' | sort | sha256sum | cut -c1-16); left=$(node -p "JSON.parse(require('fs').readFileSync('$P/evidence/watchdog/$id/result.json')).leftBehind.length" 2>/dev/null)
 echo "{\"run\":\"$id\",\"command\":\"node watchdog.mjs $id load/run.mjs $1 $2\",\"started\":\"$s\",\"ended\":\"$e\",\"exit\":$x,\"books\":$b,\"containersSame\":$([ $before = $after ] && echo true || echo false),\"leftBehind\":${left:-null},\"serverLimits\":\"$box\",\"realPages\":${real:-0}}" >> $L
 grep -E "^(OK|NOT OK)|watchdog|rror" $P/evidence/load/$id.log | cut -c1-900; cut -c1-500 $P/evidence/load/$id.books.log; [ $x = 0 ] && [ $b = 0 ] && [ $before = $after ] && [ "$left" = 0 ] || { echo "ENDED at $id: exit $x books $b left $left"; exit 1; }
done; echo ALL DONE
