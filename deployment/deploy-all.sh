#!/usr/bin/env bash
# Build artifacts (optional) and deploy Ideate API then app to Proxmox.
# --all also builds/deploys the marketing website.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib/ensure-linux-bash.sh
source "${SCRIPT_DIR}/lib/ensure-linux-bash.sh"
ensure_linux_bash "$@"

BUILD=false
ALL=false
EXTRA=()
for arg in "$@"; do
  case "$arg" in
    --build) BUILD=true ;;
    --all) ALL=true ;;
    --help|-h)
      cat <<EOF
Usage: $0 [--all] [--build] [--recreate] [--accept-defaults]
  From the repo root: ./deploy.sh [--all] [--build] [--recreate] [--accept-defaults]
  --all                Also deploy the marketing website (LXC 7203)
  --build              Build artifacts first (API JAR + Angular app; website too with --all)
  --recreate           Recreate LXCs from templates
  --accept-defaults    No prompts (required for unattended deploys)
EOF
      exit 0
      ;;
    *) EXTRA+=("$arg") ;;
  esac
done

if [[ ${#EXTRA[@]} -eq 0 ]]; then
  EXTRA=(--accept-defaults)
fi

if [[ "$BUILD" == true ]]; then
  "${SCRIPT_DIR}/prepare-artifacts.sh"
  if [[ "$ALL" == true ]]; then
    "${SCRIPT_DIR}/prepare-website-artifact.sh"
  fi
fi

"${SCRIPT_DIR}/proxmox/deploy-api.sh" "${EXTRA[@]}"
"${SCRIPT_DIR}/proxmox/deploy-app.sh" "${EXTRA[@]}"

if [[ "$ALL" == true ]]; then
  WEBSITE_ARGS=("${EXTRA[@]}")
  if [[ "$BUILD" == true ]]; then
    WEBSITE_ARGS+=(--skip-build)
  fi
  "${SCRIPT_DIR}/proxmox/deploy-website.sh" "${WEBSITE_ARGS[@]}"
fi
