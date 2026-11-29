#!/usr/bin/env bash
# Builds the Docker image from the current commit, pushes it to GitHub's container registry (ghcr.io) as
# ghcr.io/<owner>/<repo>:<version> and :latest, then tags the commit <version> and pushes the tag.
#
#   just release v0.1
#
# Needs a clean working tree whose HEAD is already on origin, and `docker login ghcr.io` with a token that has
# write:packages. PLATFORMS picks the CPU architectures (default linux/amd64; linux/amd64,linux/arm64 for both).
set -euo pipefail
cd "$(dirname "$0")/.."

version=${1:-}
[[ $version =~ ^v[0-9]+\.[0-9]+(\.[0-9]+)?$ ]] || { echo "Usage: just release v<major>.<minor>[.<patch>], for example: just release v0.1" >&2; exit 1; }
platforms=${PLATFORMS:-linux/amd64}

# The image lives next to the repository it is built from: git@github.com:owner/repo.git -> ghcr.io/owner/repo.
origin=$(git remote get-url origin)
slug=$(sed -E 's#^(git@github\.com:|https://github\.com/)##; s#\.git$##' <<<"$origin" | tr '[:upper:]' '[:lower:]')
[[ $slug =~ ^[a-z0-9._-]+/[a-z0-9._-]+$ ]] || { echo "origin is not a GitHub repository: $origin" >&2; exit 1; }
image=ghcr.io/$slug

# The image must be exactly a commit everyone can see, so the tag and the image always agree.
[[ -z $(git status --porcelain) ]] || { echo "Commit or stash your changes first; a release is built from a commit." >&2; git status --short >&2; exit 1; }
git fetch --quiet --tags origin
commit=$(git rev-parse HEAD)
git branch -r --contains "$commit" | grep -q . || { echo "Push $(git branch --show-current) to origin first; $commit is not on origin." >&2; exit 1; }
if git rev-parse -q --verify "refs/tags/$version" >/dev/null; then
  echo "$version is already tagged (at $(git rev-parse --short "$version^{commit}")). Pick a new version." >&2
  exit 1
fi
grep -q '"ghcr.io"' "${DOCKER_CONFIG:-$HOME/.docker}/config.json" 2>/dev/null ||
  { echo "Log in to the registry first: docker login ghcr.io -u <github user> (password: a token with write:packages)." >&2; exit 1; }

echo "Releasing $version: $image (commit ${commit:0:7}, $platforms)"
docker buildx build \
  --platform "$platforms" \
  --label "org.opencontainers.image.source=https://github.com/$slug" \
  --label "org.opencontainers.image.version=$version" \
  --label "org.opencontainers.image.revision=$commit" \
  --label "org.opencontainers.image.title=PartyHQ CE" \
  --label "org.opencontainers.image.licenses=MIT" \
  --tag "$image:$version" \
  --tag "$image:latest" \
  --push \
  .

# Tag only once the image is up, so a failed build leaves nothing to clean up.
git tag -a "$version" -m "PartyHQ CE $version" "$commit"
git push --quiet origin "refs/tags/$version"

echo
echo "Released $version"
echo "  image: $image:$version (also :latest)"
echo "  tag:   https://github.com/$slug/releases/tag/$version"
