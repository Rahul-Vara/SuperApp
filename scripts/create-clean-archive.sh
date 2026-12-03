#!/usr/bin/env bash
set -euo pipefail

OUT_FILE="${1:-superapp-source.tar.gz}"

tar -czf "$OUT_FILE" \
  --exclude='node_modules' \
  --exclude='*/node_modules' \
  --exclude='dist' \
  --exclude='*/dist' \
  --exclude='build' \
  --exclude='*/build' \
  --exclude='.turbo' \
  --exclude='*/.turbo' \
  --exclude='*.tsbuildinfo' \
  --exclude='.pnpm-store' \
  --exclude='.git' \
  --exclude='*.zip' \
  --exclude='*.tar.gz' \
  .

ls -lh "$OUT_FILE"

