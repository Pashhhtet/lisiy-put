#!/bin/bash
# Двойной щелчок — открывает игру «Лисий путь» (текущую версию из этой папки)
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
cd "$(dirname "$0")"
[ -d node_modules ] || npm install
npm start
