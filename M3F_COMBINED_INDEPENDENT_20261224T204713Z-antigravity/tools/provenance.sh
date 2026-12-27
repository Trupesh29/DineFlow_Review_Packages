cd /f/DineFlow; export GIT_OPTIONAL_LOCKS=0
echo "utc $(date -u +%FT%TZ)"; echo "branch $(git branch --show-current)"; echo "head $(git rev-parse HEAD)"; echo "tree $(git rev-parse 'HEAD^{tree}')"; echo "parent $(git rev-parse HEAD^)"
echo "tracked-modified $(git diff --name-only HEAD 2>/dev/null | wc -l)"; echo "staged $(git diff --cached --name-only | wc -l)"
echo "refs $(git for-each-ref | wc -l) sha256 $(git for-each-ref | sha256sum | cut -c1-64)"; echo "tags $(git tag | wc -l) sha256 $(git for-each-ref refs/tags | sha256sum | cut -c1-64)"
git ls-files -z --others --exclude-standard | node -e "let b='';process.stdin.on('data',d=>b+=d).on('end',()=>{const l=b.split('\0').filter(Boolean).sort();const h=s=>require('crypto').createHash('sha256').update(s).digest('hex');console.log('untracked',l.length,'joined',h(l.join('\n')),'trailing-newline',h(l.join('\n')+'\n'))})"
echo "docker:"; docker ps -a --format '{{.Names}}|{{.State}}|{{.Image}}' | sort; echo "volumes $(docker volume ls -q | wc -l) networks $(docker network ls -q | wc -l)"; df -BM /c /d /f | awk 'NR>1{print $NF,$4}'
