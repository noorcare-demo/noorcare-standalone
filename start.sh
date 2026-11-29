#!/usr/bin/env bash
# تشغيل مجمع النور الطبي — يثبت ويبني عند الحاجة ثم يشغّل الخادم
set -e
cd "$(dirname "$0")"
if [ ! -d app/node_modules ]; then
  echo "تثبيت الحزم أول مرة..."
  (cd app && npm install && npm run build)
elif [ ! -d app/dist ]; then
  echo "بناء الواجهة..."
  (cd app && npm run build)
fi
echo "يفتح على http://localhost:${PORT:-8080}"
exec node server/server.js
