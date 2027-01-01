#!/usr/bin/env bash
# Serve the site locally for review, with preview files at the production paths (/live/data/<name>.json).
#
#   tools/landowner/serve.sh <port> [directory of preview files]
#
# Without a directory it uses tools/landowner/fixtures, which only the stub landowner-preview-client.js can read.
# The staged copy goes in a new temporary directory and is removed on exit. POST /api/count is not served here,
# so counting fails quietly, as it does in production with no database bound.
set -euo pipefail
if [ $# -lt 1 ] || [ $# -gt 2 ]; then echo "usage: $0 <port> [preview-dir]" >&2; exit 64; fi
here="$(cd "$(dirname "$0")" && pwd)"
data="${2:-$here/fixtures}"
[ -d "$data" ] || { echo "no such directory: $data" >&2; exit 66; }
site="$(mktemp -d)"
trap 'rm -rf "$site"' EXIT
"$here/../stage_site.sh" "$site"
mkdir -p "$site/live/data"
cp "$data"/*.json "$site/live/data/"
echo "http://127.0.0.1:$1/product-landowner-check.html"
python3 -m http.server "$1" --bind 127.0.0.1 --directory "$site"
