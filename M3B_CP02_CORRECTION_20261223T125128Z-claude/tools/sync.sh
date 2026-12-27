# Copies the candidate from the repository into the isolated workspace.
W=$1; cd /f/DineFlow; { git diff --name-only HEAD; git ls-files --others --exclude-standard apps packages tests; } | while read f; do mkdir -p "$W/$(dirname "$f")"; cp "$f" "$W/$f"; done
