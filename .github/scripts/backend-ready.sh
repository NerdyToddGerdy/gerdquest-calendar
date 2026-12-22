#!/usr/bin/env bash
# Is the backend that this commit needs live on prod? Used by pages.yml, so the
# site never goes out ahead of the API changes released with it.
#
# Finds the newest commit on main that changed the backend, then looks for a
# successful "BE deploy · prod" run of that commit or a later one. Prints
# "true" or "false" (the reason goes to stderr). Needs the full history, gh,
# GH_REPO and GH_TOKEN (actions: read).
set -euo pipefail

# The same paths that start deploy-prod.yml.
paths=(
  infra/cdk ':(exclude)infra/cdk/package-lock.json'
  packages/api-types ':(exclude)packages/api-types/package.json'
  packages/engine ':(exclude)packages/engine/package.json'
  .env.production
  .github/workflows/deploy-prod.yml
  .github/scripts/set-google-secret.sh
)

head=${1:-HEAD}
need=$(git log -1 --first-parent -m --format=%H "$head" -- "${paths[@]}")
if [ -z "$need" ]; then
  echo "No backend change in the history." >&2
  echo true
  exit 0
fi

deployed=$(gh api "repos/${GH_REPO:?}/actions/workflows/deploy-prod.yml/runs?branch=main&status=success&per_page=30" --jq '.workflow_runs[].head_sha')
for sha in $deployed; do
  if git merge-base --is-ancestor "$need" "$sha" 2>/dev/null; then
    echo "Backend change ${need:0:7} is live (deployed with ${sha:0:7})." >&2
    echo true
    exit 0
  fi
done
echo "Backend change ${need:0:7} isn't live on prod yet." >&2
echo false
