// Liquid Glass return-to-top button ("F3") for Chromium browsers.
//
// Loaded INSTEAD of container.js + button.js + glass-return-to-top.js when the inline
// detector in the page <head> finds a Chromium engine whose backdrop-filter accepts an
// SVG url() (see _includes/head.html and index.html). Every other browser (Safari, every
// iOS browser, Firefox) keeps the WebGL button over the per-page snapshots baked on deploy into /img/glass/<page>/,
// untouched. Signed off by Alex on the glass demo, 2026-12-01: Shine 11, Body 0.
//
// Layers inside #return-to-top, bottom to top:
//   lens    backdrop-filter: url(#rtt-f3-lens-N). An SVG feDisplacementMap bevel lens. The map
//           comes from a squircle height field refracted with Snell's law (IOR 1.5), so the
//           flat centre is not displaced and only the outer rim band (~34% of the radius)
//           bends the page. R, G and B bend by slightly different amounts.
//   b1..b4  four stacked backdrop blurs (1.5 / 3 / 5 / 8 px x 0.8). Each has a soft radial
//           mask, and the bigger blurs fade out sooner. The blur is strongest in the centre and
//           feathers to nothing before the rim, so there is no visible disc.
//   shade   very light inner shadow on the lower edge
//   spec    faint hairline rim + top lip (opacity tied to the shine strength)
//   shine   canvas. The old WebGL button's rim maths (js/container.js) re-run on every scroll
//           frame: near the rim each pixel looks at page content far above / below the
//           button, and only the bright part is painted. It reads the page from tiny copies of
//           the <img> elements already on it, never from a baked snapshot.
//           ⛔ NO mix-blend-mode on any layer: in Chromium a blended sibling silently switches
//           off every backdrop-filter in the button and the glass goes clear.
//   glow    press glow, then the arrow (stable white with a faint glyph shadow).
//
// prefers-reduced-transparency: reduce -> solid dark disc, same white arrow.
// On the homepage on phones, the Watch Reels pill still needs the WebGL classes and the
// snapshot JPG, so this file loads container.js + button.js + glass-watch-reels.js for it,
// only when that pill is actually displayed.

(function () {
    'use strict';

    var SHINE = 0.11;                                   // demo "Shine" 11 (0-150 scale)
    var SPEC = Math.min(1, 0.15 + 0.45 * SHINE);        // hairline rim / top lip opacity
    var FS = 0.8;                                       // demo "Body" 0 -> blur scale 0.8, no fill
    var NS = 'http://www.w3.org/2000/svg';

    var CSS = [
        // The wrapper fades with opacity. An ancestor with opacity < 1 cuts backdrop-filter off
        // from the page, so keep the wrapper opaque and fade the layers themselves.
        'html.rtt-f3 #glass-wrapper{opacity:1!important}',
        '#glass-wrapper #return-to-top.rtt-f3{position:absolute;left:0;top:0;width:70px;height:70px;border-radius:50%;',
        'font:28px/1 system-ui,-apple-system,sans-serif;color:#fff;--px:50%;--py:50%;--glow:0;',
        'transition:transform .45s cubic-bezier(.34,1.56,.64,1)}',
        '@media (max-width:480px){#glass-wrapper #return-to-top.rtt-f3{width:65px;height:65px;font-size:26px}}',
        '.rtt-f3>i{position:absolute;inset:0;border-radius:50%;pointer-events:none;opacity:0;transition:opacity .3s ease}',
        '#glass-wrapper.visible .rtt-f3>i{opacity:1}',
        'html.lightbox-open #glass-wrapper .rtt-f3>i{opacity:0}',
        '.rtt-f3 .f3-b1{-webkit-backdrop-filter:blur(' + (FS * 1.5) + 'px) saturate(1.25);backdrop-filter:blur(' + (FS * 1.5) + 'px) saturate(1.25);',
        '-webkit-mask:radial-gradient(closest-side,#000 0%,#000 42%,rgb(0 0 0/.7) 56%,rgb(0 0 0/.3) 68%,transparent 78%);',
        'mask:radial-gradient(closest-side,#000 0%,#000 42%,rgb(0 0 0/.7) 56%,rgb(0 0 0/.3) 68%,transparent 78%)}',
        '.rtt-f3 .f3-b2{-webkit-backdrop-filter:blur(' + (FS * 3) + 'px);backdrop-filter:blur(' + (FS * 3) + 'px);',
        '-webkit-mask:radial-gradient(closest-side,#000 0%,#000 30%,rgb(0 0 0/.7) 45%,rgb(0 0 0/.3) 58%,transparent 68%);',
        'mask:radial-gradient(closest-side,#000 0%,#000 30%,rgb(0 0 0/.7) 45%,rgb(0 0 0/.3) 58%,transparent 68%)}',
        '.rtt-f3 .f3-b3{-webkit-backdrop-filter:blur(' + (FS * 5) + 'px);backdrop-filter:blur(' + (FS * 5) + 'px);',
        '-webkit-mask:radial-gradient(closest-side,#000 0%,#000 18%,rgb(0 0 0/.7) 34%,rgb(0 0 0/.3) 47%,transparent 58%);',
        'mask:radial-gradient(closest-side,#000 0%,#000 18%,rgb(0 0 0/.7) 34%,rgb(0 0 0/.3) 47%,transparent 58%)}',
        '.rtt-f3 .f3-b4{-webkit-backdrop-filter:blur(' + (FS * 8) + 'px);backdrop-filter:blur(' + (FS * 8) + 'px);',
        '-webkit-mask:radial-gradient(closest-side,#000 0%,#000 6%,rgb(0 0 0/.7) 22%,rgb(0 0 0/.3) 34%,transparent 44%);',
        'mask:radial-gradient(closest-side,#000 0%,#000 6%,rgb(0 0 0/.7) 22%,rgb(0 0 0/.3) 34%,transparent 44%)}',
        // style.css strips box-shadow from everything in #glass-wrapper (no drop shadows);
        // these two INSET shadows are part of the glass, so they need the higher specificity.
        '#glass-wrapper .rtt-f3 .f3-shade{box-shadow:inset 0 -7px 10px -9px rgb(20 22 30/.22)!important}',
        '#glass-wrapper .rtt-f3 .f3-spec{box-shadow:inset 0 0 0 .5px rgb(255 255 255/.6),inset 0 1px 1px -.5px rgb(255 255 255/.8)!important}',
        '#glass-wrapper.visible .rtt-f3 .f3-spec{opacity:' + SPEC.toFixed(3) + '}',
        '.rtt-f3 .f3-spec::before{content:"";position:absolute;inset:0;border-radius:inherit;padding:.75px;opacity:.7;',
        'background:conic-gradient(from -45deg,rgb(255 255 255/.95),rgb(255 255 255/.18) 18%,rgb(255 255 255/.06) 32%,',
        'rgb(255 255 255/.55) 50%,rgb(255 255 255/.06) 68%,rgb(255 255 255/.18) 82%,rgb(255 255 255/.95));',
        '-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude}',
        '.rtt-f3 canvas{position:absolute;inset:0;width:100%;height:100%;border-radius:50%;pointer-events:none}',
        '.rtt-f3 .f3-glow{background:radial-gradient(circle at var(--px) var(--py),rgb(255 255 255/.55),transparent 62%);transition:opacity .25s ease}',
        '#glass-wrapper.visible .rtt-f3 .f3-glow{opacity:var(--glow)}',
        '.rtt-f3 b{position:absolute;inset:0;display:grid;place-items:center;font-weight:normal;pointer-events:none;',
        'text-shadow:0 1px 2px rgb(0 0 0/.45),0 0 1px rgb(0 0 0/.4),0 0 6px rgb(0 0 0/.18)}',
        '@media (hover:hover){#return-to-top.rtt-f3:hover{transform:scale(1.06);--glow:.25}}',
        '#return-to-top.rtt-f3:active{transform:scale(1.14);--glow:1;transition-duration:.18s}',
        '@media (prefers-reduced-transparency:reduce){',
        '.rtt-f3 .f3-lens,.rtt-f3 .f3-b1,.rtt-f3 .f3-b2,.rtt-f3 .f3-b3,.rtt-f3 .f3-b4,.rtt-f3 canvas{display:none}',
        '.rtt-f3 .f3-shade{background:#2a2a30}}',
        '@media (prefers-reduced-motion:reduce){#return-to-top.rtt-f3,.rtt-f3>i{transition:none}}'
    ].join('');

    // ---------- bevel lens: one SVG filter per button size (70px desktop, 65px phones)
    var svg = null, lenses = {};
    function el(parent, tag, attrs) {
        var e = document.createElementNS(NS, tag);
        for (var k in attrs) e.setAttribute(k, attrs[k]);
        parent.appendChild(e); return e;
    }
    function lensMap(S, bezel) {
        var D = Math.min(2, window.devicePixelRatio || 1), N = Math.round(S * D), c = document.createElement('canvas');
        c.width = c.height = N;
        var x = c.getContext('2d'), im = x.createImageData(N, N), d = im.data, R = S / 2;
        // squircle bevel h(u) = (1 - (1-u)^4)^(1/4), u = 0 at the rim -> 1 where the flat top starts
        var h = function (u) { return Math.pow(1 - Math.pow(1 - Math.min(1, Math.max(0, u)), 4), 0.25); };
        var P = [], M = 0, K = 200;
        for (var i = 0; i <= K; i++) {
            var u = i / K, du = 1 / K, sl = (h(u + du) - h(u - du)) / (2 * du), th = Math.atan(sl * 1.4);
            P.push(Math.sin(th - Math.asin(Math.sin(th) / 1.5))); if (P[i] > M) M = P[i];
        }
        for (var y = 0; y < N; y++) for (var X = 0; X < N; X++) {
            var ox = (X + 0.5) / D - R, oy = (y + 0.5) / D - R, r = Math.hypot(ox, oy), e = R - r, k = (y * N + X) * 4;
            var Rc = 128, Gc = 128;
            if (e > -1 && r > 0 && Math.max(0, e) < bezel) {
                var m = P[Math.round(Math.max(0, e) / bezel * K)] / M;
                Rc = 128 - ox / r * m * 127; Gc = 128 - oy / r * m * 127;   // sample inward: content bends round the rim
            }
            d[k] = Rc; d[k + 1] = Gc; d[k + 2] = 0; d[k + 3] = 255;
        }
        x.putImageData(im, 0, 0); return c.toDataURL();
    }
    function lens(S) {
        if (lenses[S]) return lenses[S];
        if (!svg) {
            svg = el(document.body, 'svg', { width: 0, height: 0, 'aria-hidden': 'true', focusable: 'false' });
            svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
        }
        var id = 'rtt-f3-lens-' + S, bezel = 12 * S / 70, scale = 42 * S / 70;
        var f = el(svg, 'filter', { id: id, x: 0, y: 0, width: S, height: S, filterUnits: 'userSpaceOnUse',
            primitiveUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB' });
        el(f, 'feGaussianBlur', { 'in': 'SourceGraphic', stdDeviation: 1.3, edgeMode: 'duplicate', result: 'soft' });
        var url = lensMap(S, bezel);
        var im = el(f, 'feImage', { x: 0, y: 0, width: S, height: S, preserveAspectRatio: 'none', result: 'map' });
        im.setAttribute('href', url); im.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', url);
        var CM = ['1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0', '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0',
                  '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0'];
        ['r', 'g', 'b'].forEach(function (c, i) {
            el(f, 'feDisplacementMap', { 'in': 'soft', in2: 'map', scale: scale * [1, 1.07, 1.14][i],
                xChannelSelector: 'R', yChannelSelector: 'G', result: 'd' + c });
            el(f, 'feColorMatrix', { 'in': 'd' + c, type: 'matrix', values: CM[i], result: 'c' + c });
        });
        el(f, 'feBlend', { 'in': 'cr', in2: 'cg', mode: 'screen', result: 'rg' });
        el(f, 'feBlend', { 'in': 'rg', in2: 'cb', mode: 'screen', result: 'rgb' });
        el(f, 'feColorMatrix', { 'in': 'rgb', type: 'saturate', values: 1.4 });
        return (lenses[S] = 'url(#' + id + ')');
    }

    // ---------- shine: the old button's rim maths, fed from small copies of on-page images
    var RIM_I = 0.043, RIM_D = 0.25, CORNER = 0.078, RIPPLE = 0.100;   // window.glassControls of the WebGL button
    var LX = -0.6, LY = -0.8, BAND = 128, BG = [0, 0, 0];
    var grid = null, gridDirty = true;
    function index() {
        grid = []; gridDirty = false;
        var sx = window.scrollX, sy = window.scrollY, imgs = document.images;
        for (var i = 0; i < imgs.length; i++) {
            var img = imgs[i];
            if (!img.complete || !img.naturalWidth || img.closest('#glass-wrapper')) continue;
            var r = img.getBoundingClientRect();
            if (r.width < 24 || r.height < 24) continue;
            var e = img._rttShine || (img._rttShine = { img: img });
            e.x = r.left + sx; e.y = r.top + sy; e.w = r.width; e.h = r.height;
            for (var b = Math.floor(e.y / BAND); b <= Math.floor((e.y + e.h) / BAND); b++) (grid[b] || (grid[b] = [])).push(e);
        }
    }
    function thumb(e) {      // built the first time a pixel lands on this image
        e.f = false;
        try {
            var img = e.img, tw = Math.max(4, Math.round(e.w / 10)), th = Math.max(4, Math.round(e.h / 10));
            var c = document.createElement('canvas'); c.width = tw; c.height = th;
            var x = c.getContext('2d', { willReadFrequently: true });
            var iw = img.naturalWidth, ih = img.naturalHeight, k = Math.max(tw / iw, th / ih), sw = tw / k, sh = th / k;
            x.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, 0, 0, tw, th);   // ≈ object-fit: cover
            var d = x.getImageData(0, 0, tw, th).data, f = new Float32Array(tw * th * 3);
            for (var i = 0, j = 0; i < d.length; i += 4, j += 3) { f[j] = d[i] / 255; f[j + 1] = d[i + 1] / 255; f[j + 2] = d[i + 2] / 255; }
            e.tw = tw; e.th = th; e.f = f;
        } catch (err) { /* cross-origin image: canvas is tainted, ignore it */ }
    }
    function sample(px, py, out) {
        var list = grid[Math.floor(py / BAND)];
        if (list) for (var i = 0; i < list.length; i++) {
            var e = list[i];
            if (px < e.x || px >= e.x + e.w || py < e.y || py >= e.y + e.h) continue;
            if (e.f === undefined) thumb(e);
            if (!e.f) continue;
            var u = Math.min(e.tw - 1.001, Math.max(0, (px - e.x) / e.w * e.tw - 0.5)),
                v = Math.min(e.th - 1.001, Math.max(0, (py - e.y) / e.h * e.th - 0.5));
            var x0 = u | 0, y0 = v | 0, fx = u - x0, fy = v - y0, f = e.f, w = e.tw;
            var a = (y0 * w + x0) * 3, b = a + 3, c = a + w * 3, d = c + 3;
            for (var k = 0; k < 3; k++)
                out[k] = (f[a + k] * (1 - fx) + f[b + k] * fx) * (1 - fy) + (f[c + k] * (1 - fx) + f[d + k] * fx) * fy;
            return out;
        }
        out[0] = BG[0]; out[1] = BG[1]; out[2] = BG[2]; return out;
    }
    function ss(a, b, x) { var t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
    var tmp = [0, 0, 0];
    function rowLum(py) {    // the old button's "sampled gradient": average of a whole-width page row
        var L = 0, n = 0, W = window.innerWidth;
        for (var x = 0; x < 1; x += 0.05) for (var o = -5; o <= 5; o += 5) {
            sample(x * W, py + o, tmp); L += 0.2126 * tmp[0] + 0.7152 * tmp[1] + 0.0722 * tmp[2]; n++;
        }
        return L / n;
    }
    var s0 = [0, 0, 0], s1 = [0, 0, 0], s2 = [0, 0, 0], ctx = null, imgData = null;
    function drawShine(btn, canvas) {
        var S = btn.offsetWidth, r = btn.getBoundingClientRect();
        if (!S || !r.width) return;
        if (gridDirty || !grid) index();
        var DPR = Math.min(2, window.devicePixelRatio || 1), N = Math.round(S * DPR);
        if (canvas.width !== N || !imgData) { canvas.width = canvas.height = N; ctx = canvas.getContext('2d'); imgData = ctx.createImageData(N, N); }
        var px = imgData.data, R = S / 2, sc = r.width / S, texW = window.innerWidth, texH = document.documentElement.scrollHeight;
        var cx = r.left + r.width / 2 + window.scrollX, cy = r.top + r.height / 2 + window.scrollY;
        var bT = rowLum(cy - 0.4 * S), bM = rowLum(cy), bB = rowLum(cy + 0.4 * S);
        for (var iy = 0; iy < N; iy++) for (var ix = 0; ix < N; ix++) {
            var k = (iy * N + ix) * 4, u = (ix + 0.5) / N, v = (iy + 0.5) / N, ox = (u - 0.5) * S, oy = (v - 0.5) * S;
            var rr = Math.hypot(ox, oy), aa = Math.min(1, Math.max(0, R + 0.5 - rr));
            if (aa <= 0) { px[k + 3] = 0; continue; }
            var d = Math.max(0, R - rr), nx = rr ? ox / rr : 0, ny = rr ? oy / rr : 0;
            var rim = Math.exp(-d * RIM_D);
            var cd = Math.max(Math.min(u, 1 - u), Math.min(v, 1 - v)) * S, corner = Math.exp(-cd * 0.3) * CORNER;
            var rip = Math.sin(d / S * 25) * RIPPLE * rim, tot = rim * RIM_I + corner;
            var sx = cx + ox * sc + (nx * tot - ny * rip) * texW, sy = cy + oy * sc + (ny * tot + nx * rip) * texH;
            sample(sx, sy, s0); sample(sx - ny * 16, sy + nx * 16, s1); sample(sx + ny * 16, sy - nx * 16, s2);
            var cr = (s0[0] + s1[0] + s2[0]) / 3, cg = (s0[1] + s1[1] + s2[1]) / 3, cb = (s0[2] + s1[2] + s2[2]) / 3;
            var L = 0.2126 * cr + 0.7152 * cg + 0.0722 * cb;
            var rimShine = rim * 1.6 * ss(0.14, 0.8, L);
            var bL = v < 0.1 ? bT : v > 0.9 ? bB : (v < 0.5 ? bT + (bM - bT) * (v - 0.1) / 0.4 : bM + (bB - bM) * (v - 0.5) / 0.4);
            var bandShine = 0.26 * ss(0.18, 0.85, bL) * (1 - rim);
            var lit = Math.max(0, nx * LX + ny * LY);
            var edge = lit * lit * Math.exp(-d / 1.8) * 0.6 + 0.08 * Math.max(0, 1 - v * 2);
            var a = Math.min(1, SHINE * (rimShine + bandShine + edge)) * aa;
            px[k] = (cr * 0.4 + 0.6) * 255; px[k + 1] = (cg * 0.4 + 0.6) * 255; px[k + 2] = (cb * 0.4 + 0.6) * 255; px[k + 3] = a * 255;
        }
        ctx.putImageData(imgData, 0, 0);
    }

    // ---------- Watch Reels pill (phones, homepage): still the WebGL version
    var pillLoaded = false;
    function loadPillIfShown() {
        if (pillLoaded) return;
        var pill = document.getElementById('reel-glass-button');
        if (!pill || getComputedStyle(pill).display === 'none') return;
        pillLoaded = true;
        // glass-return-to-top.js normally defines these; container.js falls back to different
        // defaults whenever it re-initialises without them. Same values as that file.
        window.glassControls = window.glassControls || {
            edgeIntensity: 0.000, rimIntensity: 0.043, baseIntensity: 0.000, edgeDistance: 0.410,
            rimDistance: 0.250, baseDistance: 0.160, cornerBoost: 0.078, rippleEffect: 0.100,
            blurRadius: 15.000, tintOpacity: 0.780
        };
        ['/js/container.js', '/js/button.js', '/js/glass-watch-reels.js'].forEach(function (src) {
            var s = document.createElement('script'); s.src = src + (window.RTT_V ? '?v=' + window.RTT_V : ''); s.async = false;
            document.head.appendChild(s);
        });
    }

    function init() {
        var wrapper = document.getElementById('glass-wrapper');
        loadPillIfShown();
        window.addEventListener('resize', loadPillIfShown, { passive: true });
        if (!wrapper) return;

        var style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
        var btn = document.createElement('div');
        btn.id = 'return-to-top';
        btn.className = 'smooth-scroll rtt-f3';
        btn.innerHTML = '<i class="f3-lens"></i><i class="f3-b1"></i><i class="f3-b2"></i><i class="f3-b3"></i><i class="f3-b4"></i>' +
                        '<i class="f3-shade"></i><i class="f3-spec"></i><canvas></canvas><i class="f3-glow"></i><b>↑</b>';
        wrapper.innerHTML = '';
        wrapper.appendChild(btn);
        var canvas = btn.querySelector('canvas'), lensEl = btn.querySelector('.f3-lens');
        // canvas sits in the <i> fade group visually; give it the same fade
        canvas.style.opacity = '0'; canvas.style.transition = 'opacity .3s ease';

        var size = 0;
        function sizeLens() {
            var S = btn.offsetWidth;
            if (S && S !== size) { size = S; var u = lens(S); lensEl.style.webkitBackdropFilter = u; lensEl.style.backdropFilter = u; }
        }
        sizeLens();

        var scrollToTop = function () {
            // Explicit left: 0 so the smooth scroll can never carry horizontal drift along.
            window.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
        };
        btn.addEventListener('click', scrollToTop);
        // iOS-style momentum quirk (same handling as glass-return-to-top.js): fire on touchstart
        // so a tap during momentum scroll still works, and suppress the synthetic click.
        var touchHandled = false;
        btn.addEventListener('touchstart', function (e) {
            if (e.cancelable) e.preventDefault();
            if (touchHandled) return;
            touchHandled = true;
            scrollToTop();
        }, { passive: false });
        btn.addEventListener('touchend', function () { touchHandled = false; }, { passive: true });
        btn.addEventListener('touchcancel', function () { touchHandled = false; }, { passive: true });
        btn.addEventListener('pointermove', function (e) {
            var r = btn.getBoundingClientRect();
            btn.style.setProperty('--px', (e.clientX - r.left) + 'px'); btn.style.setProperty('--py', (e.clientY - r.top) + 'px');
        }, { passive: true });

        // shine runs only while the button is shown, once per frame at most
        var shown = false, queued = false;
        var reduced = window.matchMedia('(prefers-reduced-transparency: reduce)');
        function frame() {
            queued = false;
            if (!shown || document.hidden || reduced.matches || document.documentElement.classList.contains('lightbox-open')) return;
            drawShine(btn, canvas);
        }
        function queue() { if (!queued) { queued = true; requestAnimationFrame(frame); } }

        function onScroll() {
            var shouldShow = window.scrollY >= window.innerHeight * 0.4;
            if (shouldShow && !shown) { wrapper.classList.add('visible'); shown = true; canvas.style.opacity = '1'; }
            else if (!shouldShow && shown) { wrapper.classList.remove('visible'); shown = false; canvas.style.opacity = '0'; }
            if (shown) queue();
        }
        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('resize', function () { gridDirty = true; sizeLens(); queue(); }, { passive: true });
        // lazy images arriving change what the shine can see
        document.addEventListener('load', function (e) { if (e.target.tagName === 'IMG') { gridDirty = true; queue(); } }, true);
        window.addEventListener('load', function () { gridDirty = true; queue(); });
        onScroll();

        setTimeout(function () {
            sizeLens(); queue();
            // the Watch Reels pill (scroll.js) aligns itself to the button once it exists
            window.dispatchEvent(new CustomEvent('rtt:ready'));
        }, 300);
    }

    if (document.readyState !== 'loading') init();
    else document.addEventListener('DOMContentLoaded', init);
})();
