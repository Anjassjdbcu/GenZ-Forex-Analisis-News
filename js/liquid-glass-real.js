/* =====================================================================
 * GenZ Forex — Ultra-Clear Liquid Glass v3 (iPhone Crystal Refraction)
 * Vanilla SDF edge displacement map (ratio^5.5) with crisp low blur
 * (stdDeviation 0.55) and subtle chromatic dispersion (1.07 / 1.00 / 0.93).
 * ===================================================================== */
(function () {
  "use strict";

  var SVG_NS = "http://www.w3.org/2000/svg";
  var XLINK_NS = "http://www.w3.org/1999/xlink";
  var SVG_ID = "lg-refract-defs";
  var FILTER_ID = "lg-dock-refract";
  var cache = new Map();
  var rafId = 0;
  var activeKey = "";

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function smoothstep(a, b, x) {
    var t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function sdRoundedBox(px, py, hx, hy, r) {
    var bx = Math.max(0.001, hx - r);
    var by = Math.max(0.001, hy - r);
    var dx = Math.abs(px) - bx;
    var dy = Math.abs(py) - by;
    return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r;
  }

  function buildRefractionMap(cssW, cssH, cssRadius, cssStrength) {
    var mw = Math.max(32, Math.round(cssW * 0.5));
    var mh = Math.max(16, Math.round(cssH * 0.5));
    var scaleX = cssW / mw;
    var scaleY = cssH / mh;
    var r = Math.min(cssRadius, cssW / 2, cssH / 2);
    var key = mw + "x" + mh + ":" + Math.round(r) + ":" + Math.round(cssStrength * 10);
    if (cache.has(key)) return cache.get(key);

    var canvas = document.createElement("canvas");
    canvas.width = mw;
    canvas.height = mh;
    var ctx = canvas.getContext("2d");
    if (!ctx) return null;

    var hx = cssW / 2;
    var hy = cssH / 2;
    var minHalf = Math.min(hx, hy);
    var offsets = new Float32Array(mw * mh * 2);
    var maxAbs = 0;
    var eps = 0.6;

    for (var y = 0; y < mh; y++) {
      var py = (y + 0.5) * scaleY - hy;
      for (var x = 0; x < mw; x++) {
        var px = (x + 0.5) * scaleX - hx;
        var d = sdRoundedBox(px, py, hx, hy, r);
        if (d > 2.0) continue;

        var gx = sdRoundedBox(px + eps, py, hx, hy, r) - sdRoundedBox(px - eps, py, hx, hy, r);
        var gy = sdRoundedBox(px, py + eps, hx, hy, r) - sdRoundedBox(px, py - eps, hx, hy, r);
        var gLen = Math.hypot(gx, gy);
        if (gLen < 1e-4) continue;

        var nx = gx / gLen;
        var ny = gy / gLen;
        var edgeMask = d > 0 ? smoothstep(2.0, 0, d) : 1;
        var ratio = clamp(1 + Math.min(0, d) / minHalf, 0, 1);
        /* ratio^5.5 keeps center crystal-clear while curving the outer bezel */
        var mag = cssStrength * Math.pow(ratio, 5.5) * edgeMask;

        var ox = -nx * mag;
        var oy = -ny * mag;
        var idx = (y * mw + x) * 2;
        offsets[idx] = ox;
        offsets[idx + 1] = oy;

        var ax = Math.abs(ox);
        var ay = Math.abs(oy);
        if (ax > maxAbs) maxAbs = ax;
        if (ay > maxAbs) maxAbs = ay;
      }
    }

    if (maxAbs < 0.1) return null;

    var imgData = ctx.createImageData(mw, mh);
    var data = imgData.data;
    for (var i = 0; i < mw * mh; i++) {
      var p = i * 4;
      data[p] = clamp(Math.round(127.5 + (offsets[i * 2] / maxAbs) * 127.5), 0, 255);
      data[p + 1] = clamp(Math.round(127.5 + (offsets[i * 2 + 1] / maxAbs) * 127.5), 0, 255);
      data[p + 2] = 128;
      data[p + 3] = 255;
    }
    ctx.putImageData(imgData, 0, 0);

    var result = {
      href: canvas.toDataURL("image/png"),
      scale: maxAbs * 2,
      w: Math.round(cssW),
      h: Math.round(cssH)
    };
    cache.set(key, result);
    return result;
  }

  function supportsSvgBackdrop() {
    var ua = navigator.userAgent || "";
    var isBlink = /Chrome\/|Chromium\/|Edg\//.test(ua) && !/OPR\/.*Presto/.test(ua);
    if (!isBlink) return false;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return false;
    }
    return Boolean(window.CSS && CSS.supports && CSS.supports("backdrop-filter", "url(#lg-test)"));
  }

  function el(tag, attrs) {
    var node = document.createElementNS(SVG_NS, tag);
    for (var k in attrs) {
      if (Object.prototype.hasOwnProperty.call(attrs, k)) {
        node.setAttribute(k, String(attrs[k]));
      }
    }
    return node;
  }

  /* Tight natural dispersion (R 1.07x, G 1.00x, B 0.93x) + crisp 0.55 blur */
  function ensureSvgFilter(map) {
    var svg = document.getElementById(SVG_ID);
    if (!svg) {
      svg = el("svg", { id: SVG_ID, "aria-hidden": "true", focusable: "false" });
      svg.style.cssText =
        "position:fixed;width:0;height:0;overflow:hidden;left:-9999px;top:-9999px;pointer-events:none;";
      document.body.appendChild(svg);
    }
    while (svg.firstChild) svg.removeChild(svg.firstChild);

    var defs = el("defs", {});
    var filter = el("filter", {
      id: FILTER_ID,
      x: "0",
      y: "0",
      width: map.w,
      height: map.h,
      filterUnits: "userSpaceOnUse",
      primitiveUnits: "userSpaceOnUse",
      "color-interpolation-filters": "sRGB"
    });

    filter.appendChild(el("feGaussianBlur", {
      in: "SourceGraphic",
      stdDeviation: "0.55",
      edgeMode: "duplicate",
      result: "src"
    }));

    var feImg = el("feImage", {
      x: "0",
      y: "0",
      width: map.w,
      height: map.h,
      preserveAspectRatio: "none",
      result: "map",
      href: map.href
    });
    feImg.setAttributeNS(XLINK_NS, "xlink:href", map.href);
    filter.appendChild(feImg);

    var sR = (map.scale * 1.07).toFixed(2);
    var sG = (map.scale * 1.00).toFixed(2);
    var sB = (map.scale * 0.93).toFixed(2);

    filter.appendChild(el("feDisplacementMap", {
      in: "src", in2: "map", scale: sR,
      xChannelSelector: "R", yChannelSelector: "G", result: "dR"
    }));
    filter.appendChild(el("feColorMatrix", {
      in: "dR", type: "matrix",
      values: "1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0", result: "chR"
    }));

    filter.appendChild(el("feDisplacementMap", {
      in: "src", in2: "map", scale: sG,
      xChannelSelector: "R", yChannelSelector: "G", result: "dG"
    }));
    filter.appendChild(el("feColorMatrix", {
      in: "dG", type: "matrix",
      values: "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0", result: "chG"
    }));

    filter.appendChild(el("feDisplacementMap", {
      in: "src", in2: "map", scale: sB,
      xChannelSelector: "R", yChannelSelector: "G", result: "dB"
    }));
    filter.appendChild(el("feColorMatrix", {
      in: "dB", type: "matrix",
      values: "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0", result: "chB"
    }));

    filter.appendChild(el("feBlend", { in: "chR", in2: "chG", mode: "screen", result: "rg" }));
    filter.appendChild(el("feBlend", { in: "rg", in2: "chB", mode: "screen", result: "out" }));

    defs.appendChild(filter);
    svg.appendChild(defs);
  }

  function applyDockRefraction(dock) {
    if (!dock || !supportsSvgBackdrop()) return;
    var rect = dock.getBoundingClientRect();
    var w = Math.round(rect.width);
    var h = Math.round(rect.height);
    if (w < 60 || h < 32) return;

    var cs = window.getComputedStyle(dock);
    var radius = parseFloat(cs.borderTopLeftRadius) || h / 2;
    var strength = Math.min(20, Math.min(w, h) * 0.34);
    var nextKey = w + "x" + h + ":" + Math.round(radius);
    if (nextKey === activeKey) return;

    var map = buildRefractionMap(w, h, radius, strength);
    if (!map) return;

    var probe = new Image();
    probe.onload = function () {
      activeKey = nextKey;
      ensureSvgFilter(map);
      dock.setAttribute("data-lg-refract", "on");
    };
    probe.onerror = function () {
      dock.removeAttribute("data-lg-refract");
    };
    probe.src = map.href;
  }

  function bindLightTracking(dock) {
    if (!dock || dock.getAttribute("data-lg-light-bound") === "1") return;
    dock.setAttribute("data-lg-light-bound", "1");

    function updateLight(clientX, clientY) {
      var rect = dock.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      var xPct = clamp(((clientX - rect.left) / rect.width) * 100, 6, 94);
      var yPct = clamp(((clientY - rect.top) / rect.height) * 100, 8, 92);
      dock.style.setProperty("--lg-lx", xPct.toFixed(1) + "%");
      dock.style.setProperty("--lg-ly", yPct.toFixed(1) + "%");
    }

    function resetLight() {
      dock.style.setProperty("--lg-lx", "50%");
      dock.style.setProperty("--lg-ly", "12%");
    }

    dock.addEventListener("pointerdown", function (e) {
      updateLight(e.clientX, e.clientY);
    }, { passive: true });
    dock.addEventListener("pointermove", function (e) {
      if (e.buttons > 0 || e.pointerType === "mouse") updateLight(e.clientX, e.clientY);
    }, { passive: true });
    dock.addEventListener("pointerup", resetLight, { passive: true });
    dock.addEventListener("pointercancel", resetLight, { passive: true });
    dock.addEventListener("pointerleave", resetLight, { passive: true });
  }

  function scheduleUpdate(dock) {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(function () {
      rafId = 0;
      applyDockRefraction(dock);
    });
  }

  function init() {
    var dock = document.getElementById("liquidDock");
    if (!dock) return;
    bindLightTracking(dock);
    scheduleUpdate(dock);

    if (window.ResizeObserver) {
      new ResizeObserver(function () { scheduleUpdate(dock); }).observe(dock);
    }
    window.addEventListener("resize", function () { scheduleUpdate(dock); }, { passive: true });
    window.addEventListener("orientationchange", function () {
      activeKey = "";
      scheduleUpdate(dock);
    }, { passive: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
