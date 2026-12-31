#!/bin/sh
cd "$(dirname "$0")" || exit 1
PATH="$PATH:/usr/local/bin:/opt/homebrew/bin"
if ! command -v node >/dev/null 2>&1; then
  echo "This needs a free program called Node.js."
  echo "Its page is opening now. Install the LTS version, then open this file again."
  open https://nodejs.org/en/download
  exit 0
fi
exec node play.mjs
