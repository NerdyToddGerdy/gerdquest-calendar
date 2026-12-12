#!/usr/bin/env bash
# Writes each stack's public ApiUrl output to the job summary, so the URLs for
# .env.development / .env.production can be read without AWS access. API URLs
# are public (they ship in the game); nothing secret is printed.
#
# Needs: STAGE_OUTPUTS (cdk --outputs-file path).
set -euo pipefail
: "${STAGE_OUTPUTS:?}"
{
  echo "### API URLs"
  echo
  echo "| Stack | ApiUrl |"
  echo "| --- | --- |"
  jq -r 'to_entries[] | select(.value.ApiUrl) | "| \(.key) | \(.value.ApiUrl) |"' "$STAGE_OUTPUTS"
} | tee -a "${GITHUB_STEP_SUMMARY:-/dev/stdout}"
