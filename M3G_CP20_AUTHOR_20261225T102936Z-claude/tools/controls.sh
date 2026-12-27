# bash controls.sh   The planted faults of the load program, one after another. Each run is a trial run of the real program.
cd "$(dirname "$0")"
GW_FAULT=slow FAST=8 LIMIT=175 bash trial.sh ng12 W1
GW_FAULT=one500 FAST=8 LIMIT=175 bash trial.sh ng13 W1
LIMIT=150 bash trial.sh ng14 SHARED
DEAF=phone-T3-1 LIMIT=150 bash trial.sh ng15 W3
LIMIT=110 bash trial.sh k8 W8
