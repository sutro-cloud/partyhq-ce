#!/usr/bin/env bash
# ESLint with its cache keyed on the lockfile. Type-aware results depend on the installed dependencies, which ESLint's
# own cache does not track, so a stale cache could pass a file that a dependency update broke. Arguments pass through.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
key=$(git hash-object pnpm-lock.yaml | cut -c1-12)
exec ./node_modules/.bin/eslint --cache --cache-location "node_modules/.cache/eslint/$key/" "$@"
