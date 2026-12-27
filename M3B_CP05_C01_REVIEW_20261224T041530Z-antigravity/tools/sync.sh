# bash sync.sh <workspace>  Copies the candidate from the repository into the isolated workspace.
W=$1; cd /f/DineFlow; { GIT_OPTIONAL_LOCKS=0 git diff --name-only HEAD; GIT_OPTIONAL_LOCKS=0 git ls-files --others --exclude-standard apps packages tests scripts docs/decisions; } 2>/dev/null | while read f; do mkdir -p "$W/$(dirname "$f")"; cp "$f" "$W/$f"; done
