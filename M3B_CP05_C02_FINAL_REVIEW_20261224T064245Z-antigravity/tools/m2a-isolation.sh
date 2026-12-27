# bash m2a-isolation.sh <copy> <out dir>  m2a alone and directly after each predecessor, each on its own fresh database, runner cache off, no retry. Two lanes.
T=$(cd "$(dirname "$0")" && pwd -W); W=$1; R=$2; mkdir -p $R; sha256sum $W/apps/api/src/modules/restaurant/tests/m2a.int.test.ts > $R/test-file.sha256
run() { n=$1; shift; node $T/int-observed.mjs $W $R/$n "$@" > $R/$n.txt 2>&1; echo "exit $?" >> $R/$n.txt; }
(run alone m2a; run claim-m2a guest-claim m2a) & (run qr-m2a qr-management m2a; run release-m2a release-pending-orders m2a) & wait
bad=0; for n in alone claim-m2a qr-m2a release-m2a; do echo "== $n"; tail -n 5 $R/$n.txt; grep -q "^exit 0" $R/$n.txt || bad=1; done
node -e "const f=require('fs');for(const n of ['alone','claim-m2a','qr-m2a','release-m2a'])for(const x of JSON.parse(f.readFileSync('$R/'+n+'.state.json')))console.log(n,'|',x.when,'| first in list',x.firstTableInApiOrder?.table,'v'+x.firstTableInApiOrder?.version,'open',x.firstTableInApiOrder?.openVisits,'| T1 v'+x.T1?.version,'open',x.T1?.openVisits,'| all open visits',x.openVisits.length)"
exit $bad
