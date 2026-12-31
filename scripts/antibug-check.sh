#!/data/data/com.termux/files/usr/bin/bash
set -e
echo "=== ANTI-BUG CHECK ==="
for f in Chart.js Cs.js js/ui-ux-pro-max.js js/modules/home-desk.js js/modules/ai-chart-layers.js js/modules/ai-chart-smc-renderer.js js/modules/ai-session-controller.js; do
  if [ -f "$f" ]; then
    node --check "$f" && echo "OK: $f"
  fi
done
echo "SEMUA FILE LOLOS ANTI-BUG CHECK"
