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

# Load teams, players, and games from a JSON file into the running app (safe to rerun)
seed file="seed/party.json":
    @pnpm --silent --filter @playgiving/server seed "{{justfile_directory()}}/{{file}}"

# Ask the .env questions again
env:
    node scripts/setup-env.mjs --reconfigure

# Run every test suite once
test:
    pnpm test

# Type-check every package
typecheck:
    pnpm typecheck

# Delete the database and every upload in DATA_DIR
reset-data:
    #!/usr/bin/env bash
    set -euo pipefail
    dir=$(node -e 'try { process.loadEnvFile(".env") } catch {} console.log(process.env.DATA_DIR || "./data")')
    [[ -d $dir ]] || { echo "Nothing to delete: $dir does not exist."; exit 0; }
    read -r -p "Delete $dir with the database, photos, avatars, videos and songs? [y/N] " reply
    [[ $reply =~ ^[Yy] ]] && rm -rf -- "$dir" && echo "Deleted $dir." || echo "Kept $dir."

_ready:
    @[[ -d node_modules && -f .env ]] || ./scripts/bootstrap.sh
