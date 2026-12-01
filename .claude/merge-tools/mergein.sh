# usage: sh mergein.sh <branch>...   (run inside the integration worktree; merges origin/<branch>)
S=/c/Users/emanu/Documents/Codex/bunnyfall/.claude/merge-tools
resolve() {
  for f in $(git diff --name-only --diff-filter=U); do
    case "$f" in
      CHANGELOG.md|tools/codex/cards/*.md|docs/*.md|src/combat/balance/balanceConfig.js) python "$S/union.py" "$f" >/dev/null ;;
      docs/combat-audit/data/*) git checkout -q --ours "$f" ;;
      *) echo "MANUAL: $f"; return 1 ;;
    esac
    git add "$f"
  done
  git commit -q --no-edit
}
git checkout -q -- tools/codex/cards 2>/dev/null
for b in "$@"; do
  git merge -q --no-edit "origin/$b" >/dev/null 2>&1 || resolve || { echo "STOPPED at $b"; exit 1; }
  if git merge-base --is-ancestor "origin/$b" HEAD; then echo "merged $b"; else echo "NOT MERGED $b"; exit 1; fi
done
