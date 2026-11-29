#!/bin/sh
# The image's entrypoint. It starts as root, gives the data folder to PUID:PGID (default 1000:1000, the image's `node`
# user), and runs the app as that user, so a folder mounted from a NAS works whoever owns it. Started as another user
# already (`docker run --user`), it runs the app as that user and changes nothing.
set -eu

if [ "$(id -u)" != 0 ]; then
  exec "$@"
fi

uid=${PUID:-1000}
gid=${PGID:-1000}
case "$uid:$gid" in
  *[!0-9:]* | :* | *:) echo "PUID and PGID must be numbers, such as PUID=1026 and PGID=100 (got PUID=$uid, PGID=$gid)." >&2; exit 1 ;;
esac

data=${DATA_DIR:-/data}
mkdir -p "$data"
# Only when the folder isn't the user's yet (the first start, or new PUID/PGID): walking every upload on each start
# would be slow once the folder holds videos.
if [ "$(stat -c %u:%g "$data")" != "$uid:$gid" ]; then
  echo "Giving $data to $uid:$gid (PUID and PGID)."
  # A share that refuses (NFS with root squash) is reported by the app itself, which says what to do.
  chown -R "$uid:$gid" "$data" || echo "Could not change the owner of $data." >&2
fi
# Tools such as yt-dlp keep a cache in the home folder.
chown "$uid:$gid" /home/node
export HOME=/home/node

exec setpriv --reuid="$uid" --regid="$gid" --clear-groups -- "$@"
