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

# Run the admin site (Google sign-in, rooms) the way you will in production; run it next to `just start`
admin: _ready
    pnpm --filter @playgiving/admin-web build
    pnpm start:admin

# Give an existing room to an admin-site account, so it shows up there (they must have signed in once)
assign-room room email:
    @pnpm --silent --filter @playgiving/admin-server assign-room "{{room}}" "{{email}}"

# Set a new password for an admin-site email-and-password account; asks for it and signs the account out everywhere
set-password email:
    #!/usr/bin/env bash
    set -euo pipefail
    read -r -s -p "New password for {{email}}: " password; echo
    read -r -s -p "Type it again: " again; echo
    [[ $password == "$again" ]] || { echo "The two passwords don't match. Nothing changed."; exit 1; }
    NEW_PASSWORD=$password pnpm --silent --filter @playgiving/admin-server set-password "{{email}}"

# Translate the game library's new or edited templates into every language (uses OPENAI_API_KEY; safe to rerun)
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
