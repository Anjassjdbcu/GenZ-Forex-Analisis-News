/* =====================================================================
 * GenZ Forex — Real Liquid Glass Edge Refraction Engine
 * Direct vanilla port of bilalgursen/liquid-glass refractionMap.ts
 * (sdBox SDF + smoothstep + -dir * strength * ratio^8 R/G PNG map)
 * applied strictly to #liquidDock UI chrome with touch-leaning Fresnel.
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

  /* Mirrors createRefractionMap from controls/glass/refractionMap.ts */
  function buildRefractionMap(width, height, radius, strength) {
    var w = Math.max(16, Math.round(width));
    var h = Math.max(16, Math.round(height));
    var r = Math.min(radius, w / 2, h / 2);
    var key = w + "x" + h + ":" + Math.round(r) + ":" + Math.round(strength * 10);
    if (cache.has(key)) return cache.get(key);

    var canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    var ctx = canvas.getContext("2d");
    if (!ctx) return null;

    var hx = w / 2;
    var hy = h / 2;
    var minHalf = Math.min(hx, hy);
    var offsets = new Float32Array(w * h * 2);
    var maxAbs = 0;
    var eps = 0.5;

    for (var y = 0; y < h; y++) {
      var py = y + 0.5 - hy;
      for (var x = 0; x < w; x++) {
        var px = x + 0.5 - hx;
        var d = sdRoundedBox(px, py, hx, hy, r);
        var idx = (y * w + x) * 2;
        if (d > 1.5) continue;

        /* Analytic-smooth outward normal via SDF finite difference */
        var gx = sdRoundedBox(px + eps, py, hx, hy, r) - sdRoundedBox(px - eps, py, hx, hy, r);
        var gy = sdRoundedBox(px, py + eps, hx, hy, r) - sdRoundedBox(px, py - eps, hx, hy, r);
        var gLen = Math.hypot(gx, gy);
        if (gLen < 1e-4) continue;

        var nx = gx / gLen;
        var ny = gy / gLen;
        var edgeMask = d > 0 ? smoothstep(1.5, 0, d) : 1;
        var ratio = clamp(1 + Math.min(0, d) / minHalf, 0, 1);
        var mag = strength * Math.pow(ratio, 8) * edgeMask;

        var ox = -nx * mag;
        var oy = -ny * mag;
        offsets[idx] = ox;
        offsets[idx + 1] = oy;

        var absX = Math.abs(ox);
        var absY = Math.abs(oy);
        if (absX > maxAbs) maxAbs = absX;
        if (absY > maxAbs) maxAbs = absY;
      }
    }

    if (maxAbs < 0.05) return null;

    var imgData = ctx.createImageData(w, h);
    var data = imgData.data;
    for (var i = 0; i < w * h; i++) {
      var p = i * 4;
      var dx = offsets[i * 2];
      var dy = offsets[i * 2 + 1];
      data[p] = clamp(Math.round(127.5 + (dx / maxAbs) * 127.5), 0, 255);
      data[p + 1] = clamp(Math.round(127.5 + (dy / maxAbs) * 127.5), 0, 255);
      data[p + 2] = 128;
      data[p + 3] = 255;
    }
    ctx.putImageData(imgData, 0, 0);

    var result = {
      href: canvas.toDataURL("image/png"),
      scale: Number((maxAbs * 2).toFixed(2)),
      w: w,
      h: h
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

  function ensureSvgFilter(map) {
    var svg = document.getElementById(SVG_ID);
    if (!svg) {
      svg = document.createElementNS(SVG_NS, "svg");
      svg.setAttribute("id", SVG_ID);
      svg.setAttribute("aria-hidden", "true");
      svg.setAttribute("focusable", "false");
      svg.style.cssText =
        "position:fixed;width:0;height:0;overflow:hidden;left:-9999px;top:-9999px;pointer-events:none;";
      document.body.appendChild(svg);
    }

    while (svg.firstChild) svg.removeChild(svg.firstChild);

    var defs = document.createElementNS(SVG_NS, "defs");
    var filter = document.createElementNS(SVG_NS, "filter");
    filter.setAttribute("id", FILTER_ID);
    filter.setAttribute("x", "0");
    filter.setAttribute("y", "0");
    filter.setAttribute("width", String(map.w));
    filter.setAttribute("height", String(map.h));
    filter.setAttribute("filterUnits", "userSpaceOnUse");
    filter.setAttribute("primitiveUnits", "userSpaceOnUse");
    filter.setAttribute("color-interpolation-filters", "sRGB");

    var blur = document.createElementNS(SVG_NS, "feGaussianBlur");
    blur.setAttribute("in", "SourceGraphic");
    blur.setAttribute("stdDeviation", "6");
    blur.setAttribute("edgeMode", "duplicate");
    blur.setAttribute("result", "frosted");

    var feImg = document.createElementNS(SVG_NS, "feImage");
    feImg.setAttribute("x", "0");
    feImg.setAttribute("y", "0");
    feImg.setAttribute("width", String(map.w));
    feImg.setAttribute("height", String(map.h));
    feImg.setAttribute("preserveAspectRatio", "none");
    feImg.setAttribute("result", "disp");
    feImg.setAttribute("href", map.href);
    feImg.setAttributeNS(XLINK_NS, "xlink:href", map.href);

    var disp = document.createElementNS(SVG_NS, "feDisplacementMap");
    disp.setAttribute("in", "frosted");
    disp.setAttribute("in2", "disp");
    disp.setAttribute("scale", String(map.scale));
    disp.setAttribute("xChannelSelector", "R");
    disp.setAttribute("yChannelSelector", "G");

    filter.appendChild(blur);
    filter.appendChild(feImg);
    filter.appendChild(disp);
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
    var strength = Math.min(16, Math.min(w, h) * 0.24);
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

  /* Specular highlight leans subtly toward finger/cursor (engine.ts:1584) */
  function bindLightTracking(dock) {
    if (!dock || dock.getAttribute("data-lg-light-bound") === "1") return;
    dock.setAttribute("data-lg-light-bound", "1");

    function updateLight(clientX, clientY) {
      var rect = dock.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      var xPct = clamp(((clientX - rect.left) / rect.width) * 100, 4, 96);
      var yPct = clamp(((clientY - rect.top) / rect.height) * 100, 6, 94);
      dock.style.setProperty("--lg-lx", xPct.toFixed(1) + "%");
      dock.style.setProperty("--lg-ly", yPct.toFixed(1) + "%");
    }

    function resetLight() {
      dock.style.setProperty("--lg-lx", "50%");
      dock.style.setProperty("--lg-ly", "18%");
    }

    dock.addEventListener("pointerdown", function (e) {
      updateLight(e.clientX, e.clientY);
    }, { passive: true });
    dock.addEventListener("pointermove", function (e) {
      if (e.buttons > 0 || e.pointerType === "mouse") {
        updateLight(e.clientX, e.clientY);
      }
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
      var ro = new ResizeObserver(function () {
        scheduleUpdate(dock);
      });
      ro.observe(dock);
    }
    window.addEventListener("resize", function () {
      scheduleUpdate(dock);
    }, { passive: true });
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
