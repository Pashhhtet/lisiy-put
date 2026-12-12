#!/bin/bash
# Двойной щелчок — собирает «Лисий путь.app» в папке dist (и zip, чтобы отправить друзьям)
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
cd "$(dirname "$0")"
[ -d node_modules ] || npm install
npm run dist:mac && open dist
