/* scene-candles.js — NOVA 주식 히어로 배경 (Canvas 2D).
   시퀀스 내러티브:
   ① 하락하던 차트가 그려지고 → 마지막 캔들이 쭈욱 급반등(초록) → 전체 페이드아웃
   ② 상승하던 차트가 그려지고 → 마지막 캔들이 쭈욱 급락(빨강) → 전체 페이드아웃
   ①↔② 무한 반복. 의존성 없음. */
(function () {
  "use strict";

  function start() {
    var canvas = document.getElementById("hero-candles");
    if (!canvas) return;
    var ctx = canvas.getContext("2d");
    if (!ctx) return;

    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var DPR = Math.min(window.devicePixelRatio || 1, 2);
    var LIME = "#c6f53d", RED = "#ff5d5d";

    var W = 0, H = 0, gap = 0, cw = 0, N = 0;
    var candles = [], view = { mn: 0, mx: 1 };
    var dirDown = true;                 // 이번 씬: 하락추세→급반등
    var sceneStart = null, raf = null, last = 0;

    // timeline (ms)
    var PER = 52, GROW = 360, PAUSE = 240, CLIMAX = 760, HOLD = 900, FADE = 680, GAP_MS = 160;

    function easeOutBack(t) { var c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); }
    function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }

    function genScene() {
      candles = [];
      var price = dirDown ? 82 : 22;
      for (var i = 0; i < N; i++) {
        var drift = dirDown ? -1.9 : 1.9;
        var open = price;
        var close = open + drift + (Math.random() - 0.5) * 2.6;
        var high = Math.max(open, close) + Math.random() * 1.8;
        var low = Math.min(open, close) - Math.random() * 1.8;
        price = close;
        candles.push({ o: open, h: high, l: low, c: close, climax: false });
      }
      // 마지막 급반전 캔들
      var o = price, big = 24 + Math.random() * 10;
      var c = dirDown ? o + big : o - big;
      candles.push({ o: o, h: Math.max(o, c) + 1.5, l: Math.min(o, c) - 1.5, c: c, climax: true });

      var mn = 1e9, mx = -1e9;
      for (var k = 0; k < candles.length; k++) { if (candles[k].l < mn) mn = candles[k].l; if (candles[k].h > mx) mx = candles[k].h; }
      var pad = (mx - mn) * 0.14 || 1;
      view = { mn: mn - pad, mx: mx + pad };
    }

    function resize() {
      W = canvas.clientWidth || window.innerWidth;
      H = canvas.clientHeight || window.innerHeight;
      canvas.width = W * DPR; canvas.height = H * DPR;
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      N = Math.max(16, Math.min(36, Math.floor(W / 30)));
      gap = W / (N + 2); cw = Math.max(3, gap * 0.5);
      genScene();
    }

    var sceneEnd = function () { return N * PER + GROW + PAUSE + CLIMAX + HOLD + FADE + GAP_MS; };

    function draw(el) {
      ctx.clearRect(0, 0, W, H);
      var pad = H * 0.17, denom = Math.max(1, view.mx - view.mn);
      function Y(p) { return H - pad - (p - view.mn) / denom * (H - 2 * pad); }

      var climaxStart = N * PER + GROW + PAUSE;
      var fadeStart = climaxStart + CLIMAX + HOLD;
      var alpha = el < fadeStart ? 1 : Math.max(0, 1 - (el - fadeStart) / FADE);

      for (var i = 0; i < candles.length; i++) {
        var k = candles[i], prog;
        if (k.climax) prog = easeOutBack(Math.max(0, Math.min(1, (el - climaxStart) / CLIMAX)));
        else prog = easeOutCubic(Math.max(0, Math.min(1, (el - i * PER) / GROW)));
        if (prog <= 0) continue;
        prog = Math.max(0, prog);

        var x = (i + 1) * gap + gap * 0.5;
        var up = k.c >= k.o, col = up ? LIME : RED;
        var yO = Y(k.o), yC = Y(k.c), yH = Y(k.h), yL = Y(k.l), cy = (yO + yC) / 2;

        ctx.globalAlpha = (k.climax ? 1 : 0.88) * alpha;
        ctx.strokeStyle = col; ctx.fillStyle = col;
        ctx.shadowColor = col; ctx.shadowBlur = k.climax ? 18 : (up ? 8 : 5);
        ctx.lineWidth = k.climax ? 1.6 : 1.1;
        ctx.beginPath(); ctx.moveTo(x, cy + (yH - cy) * prog); ctx.lineTo(x, cy + (yL - cy) * prog); ctx.stroke();

        var bw = k.climax ? cw * 1.25 : cw;
        var bodyTop = Math.min(yO, yC), bodyH = Math.max(1.5, Math.abs(yC - yO));
        var bt = cy + (bodyTop - cy) * prog, bh = bodyH * prog;
        if (up) { ctx.fillRect(x - bw / 2, bt, bw, bh); }
        else {
          ctx.globalAlpha = (k.climax ? 0.7 : 0.42) * alpha;
          ctx.fillRect(x - bw / 2, bt, bw, bh);
          ctx.globalAlpha = (k.climax ? 1 : 0.88) * alpha; ctx.lineWidth = k.climax ? 1.6 : 1;
          ctx.strokeRect(x - bw / 2, bt, bw, bh);
        }
      }
      ctx.shadowBlur = 0; ctx.globalAlpha = 1;
    }

    function frame(ts) {
      if (sceneStart === null) sceneStart = ts;
      var el = ts - sceneStart;
      if (el >= sceneEnd()) { dirDown = !dirDown; genScene(); sceneStart = ts; el = 0; }
      draw(el);
      raf = requestAnimationFrame(frame);
    }

    function init() {
      resize();
      if (reduce) { dirDown = false; genScene(); draw(N * PER + GROW + PAUSE + CLIMAX + 1); return; }
      sceneStart = null; raf = requestAnimationFrame(frame);
    }

    window.addEventListener("resize", function () { resize(); if (reduce) draw(99999); });
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) { if (raf) { cancelAnimationFrame(raf); raf = null; } }
      else if (!reduce && !raf) { sceneStart = null; raf = requestAnimationFrame(frame); }
    });
    init();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
