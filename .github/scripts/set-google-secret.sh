#!/usr/bin/env bash
# Writes Google's OAuth client secret straight into the stage's Cognito user
# pool, so it never passes through CloudFormation or SSM. Run by the deploy
# workflows after `cdk deploy`, with the `<prefix>-google-secret` role's
# credentials (it may only update this pool's identity provider).
#
# Needs: STAGE_OUTPUTS (cdk --outputs-file path), GOOGLE_CLIENT_ID (public
# variable), GOOGLE_CLIENT_SECRET (GitHub environment secret).
set -euo pipefail
: "${GOOGLE_CLIENT_ID:?GOOGLE_CLIENT_ID variable is not set}"
: "${GOOGLE_CLIENT_SECRET:?GOOGLE_CLIENT_SECRET secret is not set in this GitHub environment}"
: "${STAGE_OUTPUTS:?}"

pool_id=$(jq -r 'to_entries[] | select(.key | endswith("-identity")) | .value.UserPoolId' "$STAGE_OUTPUTS")
[[ "$pool_id" =~ ^us-east-1_[A-Za-z0-9]+$ ]] || { echo "No user pool id in $STAGE_OUTPUTS"; exit 1; }

details=$(mktemp)
trap 'rm -f "$details"' EXIT
jq -n --arg id "$GOOGLE_CLIENT_ID" --arg secret "$GOOGLE_CLIENT_SECRET" \
  '{client_id: $id, client_secret: $secret, authorize_scopes: "openid email profile"}' > "$details"

aws cognito-idp update-identity-provider \
  --user-pool-id "$pool_id" --provider-name Google \
  --provider-details "file://$details" > /dev/null
echo "Google client secret updated for $pool_id"
