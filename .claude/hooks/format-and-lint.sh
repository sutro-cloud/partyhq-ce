#!/usr/bin/env bash
# PostToolUse hook for Edit and Write: formats the edited file, applies safe lint fixes, and hands any
# lint error that remains back to the agent (exit 2 puts stderr in front of it).
set -uo pipefail
cd "${CLAUDE_PROJECT_DIR:-$(dirname "${BASH_SOURCE[0]}")/../..}" || exit 0

file=$(jq -r '.tool_input.file_path // .tool_response.filePath // empty')
[[ -n $file && -f $file ]] || exit 0
# Only this repository's files: agents also write scratch files elsewhere.
case $(realpath "$file") in "$(pwd -P)"/*) ;; *) exit 0 ;; esac
case $file in
  *.ts | *.tsx | *.js | *.mjs | *.json | *.css | *.html | *.yaml | *.yml) ;;
  *) exit 0 ;;
esac

./node_modules/.bin/prettier --write --ignore-unknown --log-level warn "$file" >&2 || true

case $file in
  *.ts | *.tsx | *.js | *.mjs) ;;
  *) exit 0 ;;
esac
status=0
out=$(./node_modules/.bin/eslint --fix --no-warn-ignored --pass-on-unpruned-suppressions "$file" 2>&1) || status=$?
# A lint fix (an interface turned into a type, say) can leave the file unformatted, so format once more.
./node_modules/.bin/prettier --write --log-level warn "$file" >&2 || true
if ((status != 0)); then
  echo "ESLint still reports problems in $file. Fix them; docs/coding-standards.md explains each rule. Never silence a rule without asking." >&2
  echo "$out" >&2
  exit 2
fi
exit 0
