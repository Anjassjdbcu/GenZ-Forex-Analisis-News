/* === GENZ FOREX: MODE BIASA BERSIH (TANPA EFEK DROPLET / GOOEY) === */
(() => {
  "use strict";

  document
    .querySelectorAll(
      ".ux-v5-wave-crest, .ux-v5-glass-pod, .ux-v5-dot, .ux-v5-gooey-wrap, .ux-gooey-stage, .ux-droplet-icon-clone, .ux-dock-active-dot, .ux-water-drop-layer, .ux-water-ripple, #gfxcV5GooeyFilter, #gfxcGooeyWaterV5"
    )
    .forEach((el) => el.remove());

  const dock = document.getElementById("liquidDock");
  if (dock) {
    delete dock.dataset.v5PopWave;
    delete dock.dataset.v5Elastic;
    delete dock.dataset.liquidV2;
    delete dock.dataset.liquidWave;
    delete dock.dataset.gooeyV5;
  }
})();
