cd F:/DineFlow-Review-Packages/M3G_CP20_C02_COMBINED_FINAL_AUTHOR_20261225T164321Z-claude/tools || exit 2
bash counted.sh "W5 1" "W6 1" "POLL 1" || exit 1
source load-env.sh; docker update --memory 512m --memory-swap 512m $GATE_TEST; docker inspect -f '{{.HostConfig.Memory}} {{.State.OOMKilled}}' $GATE_TEST; bash counted.sh "W9 1"; x=$?; docker inspect -f 'after W9: {{.HostConfig.Memory}} oom {{.State.OOMKilled}} {{.State.Status}}' $GATE_TEST; exit $x
