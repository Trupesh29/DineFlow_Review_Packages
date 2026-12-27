# bash int-serial.sh <workspace> <logdir>  The whole API integration suite exactly as the repository defines it, once, on its own database.
W=$1; D=$2; mkdir -p $D; cd $W; docker stats --no-stream --format '{{.Name}} {{.CPUPerc}} {{.MemUsage}}' > $D/load-before.txt 2>&1
mkdir -p $D; node scripts/verification/run-int-tests.mjs > $D/int-full.log 2>&1; echo "exit $?" > $D/int-full.exit
