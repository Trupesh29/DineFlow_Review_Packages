# bash money.sh   T1 to T8 on fresh copies, the independent money check, one paisa more on T5 (must differ), restored (must be exact), then receipts across the old and the new version.
cd "$(dirname "$0")"; T=$(pwd -W); E=$(dirname $T)/evidence; mkdir -p $E/money; unset RUN
for n in 1 2 3 4 5 6 7 8; do node 3-scenario.mjs T$n $M3B_ROOT/apps/api $M3B_ROOT/apps/operations/dist > $E/money/T$n.log 2>&1; echo "T$n exit $?"; done
node financial.mjs > $E/money/financial.log 2>&1; echo "against CP03/CP04 exit $?"
node oracle.mjs > $E/money/oracle-1.log 2>&1; echo "oracle exit $?"; node one-paisa.mjs +1; node oracle.mjs > $E/money/oracle-2-planted.log 2>&1; echo "oracle with one paisa more exit $?"; node one-paisa.mjs -1; node oracle.mjs > $E/money/oracle-3-restored.log 2>&1; echo "oracle restored exit $?"
node across-money.mjs C:/Users/trupe/AppData/Local/Temp/claude/s/627585686553/scratchpad/g20 > $E/money/across-money.log 2>&1; echo "receipts across versions exit $?"
