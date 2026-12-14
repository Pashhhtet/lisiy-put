#!/bin/bash
# Двойной клик: проверка, новая версия, отправка на GitHub. Алёна получит обновление сама.
cd "$(dirname "$0")" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
echo "Проверяю игру…"
npm test --silent >/dev/null 2>&1 && node tools/check-data.mjs || { echo "Есть ошибки, ничего не отправлено."; read -n1 -p "Нажми любую клавишу…"; exit 1; }
V=$(npm version patch --no-git-tag-version | tr -d v)
git add -A && git commit -q -m "$V: обновление" && git push origin main \
  && echo "Готово! Версия $V отправлена. Через 10–15 минут она появится у Алёны." \
  || echo "Не получилось отправить на GitHub. Скопируй текст выше и покажи Claude."
read -n1 -p "Нажми любую клавишу…"
