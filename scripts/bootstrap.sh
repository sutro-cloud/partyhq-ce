#!/usr/bin/env bash
# Installs what PlayGiving needs and writes .env. Safe to run again.
# Flags: --yes accepts every default without asking, --reconfigure asks the .env questions again.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

ASSUME_YES=false
for arg in "$@"; do [[ $arg == --yes ]] && ASSUME_YES=true; done
INTERACTIVE=false
[[ -t 0 && $ASSUME_YES == false ]] && INTERACTIVE=true

if [[ -t 1 ]]; then
  BOLD=$'\e[1m' DIM=$'\e[2m' GREEN=$'\e[32m' YELLOW=$'\e[33m' RED=$'\e[31m' RESET=$'\e[0m'
else
  BOLD='' DIM='' GREEN='' YELLOW='' RED='' RESET=''
fi
step() { printf '\n%s%s%s\n' "$BOLD" "$1" "$RESET"; }
ok() { printf '%s✔%s %s\n' "$GREEN" "$RESET" "$1"; }
warn() { printf '%s!%s %s\n' "$YELLOW" "$RESET" "$1"; }
fail() { printf '%s✘ %s%s\n' "$RED" "$1" "$RESET" >&2; exit 1; }
has() { command -v "$1" >/dev/null 2>&1; }

# Runs an install command after a yes/no question. Without a terminal it only prints the command.
offer() {
  local what=$1 command=$2 reply
  if [[ $INTERACTIVE == false ]]; then
    warn "$what is missing. Install it with: $command"
    return 1
  fi
  read -r -p "$what is missing. Install it now with ${BOLD}${command}${RESET}? [Y/n] " reply
  [[ -z $reply || $reply =~ ^[Yy] ]] || return 1
  bash -c "$command"
}

system_install() {
  local package=$1
  if has brew; then echo "brew install $package"
  elif has dnf; then echo "sudo dnf install -y $package"
  elif has apt-get; then echo "sudo apt-get install -y $package"
  elif has pacman; then echo "sudo pacman -S --noconfirm $package"
  elif has zypper; then echo "sudo zypper install -y $package"
  fi
}

step "Node.js"
has node || fail "Node.js 22.12 or later is required. Install it from https://nodejs.org, then run this script again."
node -e 'const [a, b] = process.versions.node.split(".").map(Number); process.exit(a > 22 || (a === 22 && b >= 12) ? 0 : 1)' \
  || fail "Node.js $(node --version) is too old. PlayGiving needs 22.12 or later."
ok "Node.js $(node --version)"

step "pnpm"
if ! has pnpm; then
  if has corepack; then
    corepack enable pnpm 2>/dev/null || offer "pnpm" "sudo corepack enable pnpm" || true
  else
    offer "pnpm" "npm install -g pnpm@10" || true
  fi
fi
has pnpm || fail "pnpm is still missing. Install pnpm 10 (https://pnpm.io/installation), then run this script again."
ok "pnpm $(pnpm --version)"

step "just"
if ! has just; then
  installer=$(system_install just)
  if [[ -n $installer ]]; then
    offer "just" "$installer" || true
  else
    warn "just is missing. Install it from https://just.systems/man/en/packages.html"
  fi
fi
if has just; then ok "just $(just --version | cut -d' ' -f2)"; else warn "Without just, start the dashboard with: pnpm dev"; fi

step "Docker"
compose_file=$(ls compose.yaml compose.yml docker-compose.yaml docker-compose.yml 2>/dev/null | head -1 || true)
if [[ -z $compose_file ]]; then
  ok "Not needed yet. PlayGiving stores its data in SQLite, and there is no compose.yaml."
elif ! has docker; then
  warn "$compose_file lists containers, but Docker is not installed: https://docs.docker.com/get-docker/"
elif ! docker info >/dev/null 2>&1; then
  warn "$compose_file lists containers, but Docker is not running. Start Docker before 'just dev'."
else
  ok "Docker is running. 'just dev' starts the containers in $compose_file."
fi

step "Packages"
pnpm install
ok "Dependencies installed"

step "Instagram downloads"
# yt-dlp lets the server download Instagram videos so the remote can play, pause, and skip them.
# It lives in .tools/ (git-ignored) rather than system-wide, and is upgraded on every run because
# Instagram changes often and old versions stop working. Without it, Instagram videos stay embedded.
if ! has python3; then
  warn "Python 3 is missing, so Instagram videos will play embedded and the remote can't pause them."
elif { [[ -x .tools/ytdlp/bin/pip ]] || python3 -m venv .tools/ytdlp; } && .tools/ytdlp/bin/pip install --quiet --disable-pip-version-check --upgrade yt-dlp; then
  ok "yt-dlp $(.tools/ytdlp/bin/yt-dlp --version)"
  has ffmpeg || warn "ffmpeg is missing. Most Instagram videos still download; install it ($(system_install ffmpeg)) for the rest."
else
  warn "Could not install yt-dlp, so Instagram videos will play embedded and the remote can't pause them."
fi

step "Settings"
node scripts/setup-env.mjs "$@"

printf '\n%sAll set.%s\n' "$BOLD$GREEN" "$RESET"
printf '  %sjust dev%s     the dashboard: API, web app, and containers with live logs\n' "$BOLD" "$RESET"
printf '  %sjust start%s   build and run it the way you will at the party\n' "$BOLD" "$RESET"
printf '  %sjust env%s     change your .env answers\n' "$BOLD" "$RESET"
