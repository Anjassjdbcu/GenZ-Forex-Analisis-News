#!/data/data/com.termux/files/usr/bin/bash
FAIL=0
echo "=== ANTI-BUG CHECK ==="
for f in Chart.js Cs.js Paket.js js/ui-ux-pro-max.js js/modules/home-desk.js js/modules/market-summary.js js/modules/news-ui.js js/modules/ai-chart-layers.js js/modules/ai-chart-smc-renderer.js js/modules/ai-session-controller.js; do
  if [ -f "$f" ]; then
    if node --check "$f"; then
      echo "OK: $f"
    else
      echo "FAIL: $f"
      FAIL=1
    fi
  fi
done
if [ "$FAIL" -ne 0 ]; then
  echo "ANTI-BUG CHECK GAGAL — COMMIT/PUSH DIBATALKAN"
  exit 1
fi
echo "SEMUA FILE LOLOS ANTI-BUG CHECK"
