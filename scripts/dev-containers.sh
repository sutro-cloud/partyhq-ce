#!/usr/bin/env bash
# The "containers" pane in `just dev`. Starts the compose services, streams their logs into the
# pane, and stops them when the pane is stopped, restarted, or the dashboard quits.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

compose_file=$(ls compose.yaml compose.yml docker-compose.yaml docker-compose.yml 2>/dev/null | head -1 || true)
if [[ -z $compose_file ]]; then
  echo "No containers to start."
  echo
  echo "PlayGiving keeps its database in a SQLite file under DATA_DIR (./data by default),"
  echo "so it needs no database server. To run a container next to the app, add it to"
  echo "compose.yaml at the repository root. This pane starts it on the next 'just dev',"
  echo "or right away when you select this pane and press r."
  exit 0
fi

command -v docker >/dev/null 2>&1 || { echo "$compose_file lists containers, but Docker is not installed."; exit 1; }
docker info >/dev/null 2>&1 || { echo "Docker is not running. Start it, then select this pane and press r."; exit 1; }

compose() { docker compose -f "$compose_file" "$@"; }

# `docker compose` runs as a CLI plugin, and the docker CLI does not pass a signal sent to it
# on to that plugin. So this script owns shutdown: it catches the signal and stops the services
# itself, and the log stream ends on its own once they stop.
stop_services() {
  trap - INT TERM
  echo
  echo "Stopping containers..."
  compose stop
  wait
  exit 0
}
trap stop_services INT TERM

compose up --detach --remove-orphans
compose logs --follow --tail 50 &
wait $!
