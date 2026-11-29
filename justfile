set shell := ["bash", "-euo", "pipefail", "-c"]

# List the recipes
default:
    @just --list --unsorted

# Install dependencies and create or update .env (flags: --yes, --reconfigure)
bootstrap *flags:
    ./scripts/bootstrap.sh {{flags}}

# Open the dashboard: API, web app, and containers, each with live logs
dev: _ready
    pnpm dev

# Build the web app and run the server the way you will at the party
start: _ready
    pnpm build
    pnpm start

# Give an existing room to an admin account, so it shows up in their portal and uses their AI keys
assign-room room username:
    @pnpm --silent --filter @playgiving/server assign-room "{{room}}" "{{username}}"

# Set a new password for an admin account; asks for it and signs the account out everywhere
set-password username:
    #!/usr/bin/env bash
    set -euo pipefail
    read -r -s -p "New password for {{username}}: " password; echo
    read -r -s -p "Type it again: " again; echo
    [[ $password == "$again" ]] || { echo "The two passwords don't match. Nothing changed."; exit 1; }
    NEW_PASSWORD=$password pnpm --silent --filter @playgiving/server set-password "{{username}}"

# Translate the game library's new or edited templates into every language (uses the first admin's OpenAI key; safe to rerun)
translate-library *args:
    @pnpm --silent --filter @playgiving/server translate-library {{args}}

# Load teams, players, and games from a JSON file into the running app (safe to rerun)
seed room file="seed/party.json":
    @pnpm --silent --filter @playgiving/server seed "{{room}}" "{{justfile_directory()}}/{{file}}"

# Ask the .env questions again
env:
    node scripts/setup-env.mjs --reconfigure

# Run every test suite once
test:
    pnpm test

# Type-check every package
typecheck:
    pnpm typecheck

# The gate before calling any work done: format, lint, types, unused code, tests
check:
    pnpm check

# Apply every safe lint fix, then format every file
fix:
    pnpm lint:fix
    pnpm format

# Format every file
fmt:
    pnpm format

# Lint the workspace (type-aware; cached per lockfile)
lint:
    pnpm lint

# Drop suppressions for violations that no longer exist, after fixing old code (the file only shrinks)
lint-prune:
    pnpm lint:prune

# Find unused files, exports, and dependencies
knip:
    pnpm knip

# Build the Docker image, push it to ghcr.io as <version> and latest, and tag the commit (e.g. just release v0.1)
release version:
    ./scripts/release.sh {{version}}

# Copy PartyHQ's mark (apps/web/src/assets/party-hq.svg) into the favicon and render its home screen icons
render-icons:
    node scripts/render-icons.mjs

# Delete the database, the secret key, and every upload in DATA_DIR
reset-data:
    #!/usr/bin/env bash
    set -euo pipefail
    dir=$(node -e 'try { process.loadEnvFile(".env") } catch {} console.log(process.env.DATA_DIR || "./data")')
    [[ -d $dir ]] || { echo "Nothing to delete: $dir does not exist."; exit 0; }
    read -r -p "Delete $dir with the database, secret key, photos, avatars, videos and songs? [y/N] " reply
    [[ $reply =~ ^[Yy] ]] && rm -rf -- "$dir" && echo "Deleted $dir." || echo "Kept $dir."

_ready:
    @[[ -d node_modules && -f .env ]] || ./scripts/bootstrap.sh
