#!/usr/bin/env bash
# Safe checkpoint commit helper for shreyas/ai-qml-simulation.
# Refuses to run on main, never pulls or force-pushes, and respects .gitignore
# (datasets/, checkpoints/, .venv/, .env* are never committed).
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$REPO_ROOT"

BRANCH="$(git rev-parse --abbrev-ref HEAD)"
if [[ "$BRANCH" == "main" || "$BRANCH" == "master" ]]; then
  echo "[auto_commit] Refusing to auto-commit directly on $BRANCH." >&2
  exit 1
fi

if [[ -z "$(git status --porcelain)" ]]; then
  echo "[auto_commit] $(date -Iseconds) No changes to commit on $BRANCH."
  exit 0
fi

TS="$(date '+%Y-%m-%d %H:%M:%S %z')"
git add -A
git -c user.name="shreyas974" -c user.email="197703281+shreyas974@users.noreply.github.com" \
  commit -m "chore(auto-checkpoint): [${TS}] snapshot on ${BRANCH}"
echo "[auto_commit] Committed checkpoint on ${BRANCH} at ${TS}."
