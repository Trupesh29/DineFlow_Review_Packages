# bash pair.sh <label> <run> <spec> "<tags>" "<tags>"  Two lanes at once, each test on its own clone and application.
S=C:/Users/trupe/AppData/Local/Temp/claude/s/627585686553/scratchpad; L=$1; N=$2; export SPEC=$3 SUITE=${SUITE:-m3f} M3B_ROOT=${M3B_ROOT:-$S/mw}; B=${BUILD:-$S/mw}; cd "$(dirname "$0")"; shift 3; i=0
for tags in "$@"; do i=$((i+1)); RUN=$N$i node m3b-e2e.mjs $L $B/apps/api ${OPS:-$B/apps/operations/dist} $B/apps/guest/dist $tags 2>&1 | cut -c1-700 & done; wait
