# source iso.sh <workspace>  Points every Node process of this shell at this run's own PostgreSQL server.
export M3B_ROOT=$1; T=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -W); eval $(M3B_ROOT=$1 node -e "import('file:///$T/lib.mjs').then(({state})=>console.log('export ISOLATE_PORT='+state.port+' ISOLATE_CONTAINER='+state.container))"); export NODE_OPTIONS="--require=$T/isolate.cjs"
