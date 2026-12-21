#!/usr/bin/env bash
# Deploy Ideate from the repo root. Forwards all args to deployment/deploy-all.sh.
# Use --all --build to build and deploy the API, Angular app, and marketing website.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
exec "${ROOT}/deployment/deploy-all.sh" "$@"
