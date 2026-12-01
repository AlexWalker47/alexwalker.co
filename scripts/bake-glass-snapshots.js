#!/usr/bin/env node
// Bakes the page snapshots that the WebGL glass return-to-top button samples
// (Safari, every iOS browser, Firefox; Chromium uses js/glass-rtt-f3.js and
// never loads them). ONE SET PER PAGE: every built page that contains
// #glass-wrapper gets 10 JPEGs, 5 viewport buckets x light/dark:
//
//     <out>/<slug>/<bucket>-<theme>.jpg      e.g. img/glass/kernel/desktop-dark.jpg
//
// <slug> is the page's path without ".html" / "index.html" ("index" for the
// homepage, "readout" for readout/index.html). js/container.js derives the
// same slug from location.pathname (Container.pageSlug) and picks the bucket
// with the same width rules (Container.getSnapshotPath). If a set is missing
// the button falls back to neutral glass, never to another page's picture.
//
// Pictures are taken at HALF resolution (deviceScaleFactor 0.5). The shader
// blurs the sample over ~45 page px and lays a 78% tint over it, so the lost
// detail is invisible, and each download is about a quarter of the size.
// container.js scales the texture back to page pixels (Container.textureSize).
//
// Runs on every deploy in .github/workflows/ci.yaml (after jekyll build,
// written straight into _site, never committed). It is fail-safe by design:
// a page that fails or times out is logged and skipped, and the script exits
// 0 unless --strict, so a bake problem can never block publishing.
//
// Usage (serve a built _site on 127.0.0.1 first — NOT port 4000 on the Mac
// Studio, that is the LiteLLM gateway):
//   npm run bake-glass -- http://127.0.0.1:5195 --site _site --out _site/img/glass
// Options:
//   --site <dir>        built site to scan for pages (default _site)
//   --out <dir>         where to write (default <site>/img/glass)
//   --pages a,b         only these slugs (default: every page with #glass-wrapper)
//   --concurrency <n>   parallel browser pages (default 4)
//   --budget-seconds <n> stop starting captures after n seconds (default 480)
//   --strict            exit 1 if any capture failed

const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const args = process.argv.slice(2);
const opt = (name, dflt) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : dflt; };
const BASE = (args.find((a) => /^https?:\/\//.test(a)) || "http://127.0.0.1:5195").replace(/\/+$/, "");
const SITE = path.resolve(opt("--site", "_site"));
const OUT = path.resolve(opt("--out", path.join(SITE, "img", "glass")));
const CONCURRENCY = Math.max(1, +opt("--concurrency", 4));
const ONLY = opt("--pages", "");
const STRICT = args.includes("--strict");
const CAPTURE_TIMEOUT_MS = 90000;
// Stop starting new captures after this many seconds and report, so the run ends
// cleanly before the CI step's own timeout (10 min) cuts it off.
const BUDGET_MS = 1000 * +opt("--budget-seconds", 480);
// Only these outside hosts are fetched: they change layout (web font, icon font CSS).
// Everything else outside the local server is blocked. In CI the visit-log pixel
// (a tailnet host), video embeds and analytics hang until timeout and hold up `load`.
const ALLOWED_HOSTS = new Set(["127.0.0.1", "localhost", "fonts.googleapis.com", "fonts.gstatic.com", "code.ionicframework.com"]);

// Width buckets must match getSnapshotPath() + Container.BAKE_WIDTH in js/container.js.
const VIEWPORTS = [
    { name: "desktop", width: 1440, height: 900 },
    { name: "tablet", width: 820, height: 1180 },
    { name: "tablet-landscape", width: 1180, height: 820 },
    { name: "mobile", width: 390, height: 844 },
    { name: "mobile-landscape", width: 844, height: 390 },
];
const THEMES = ["light", "dark"];

// Same rule as Container.pageSlug() in js/container.js.
function slugOf(rel) {
    return rel.replace(/(^|\/)index\.html$/, "$1").replace(/\.html$/, "").replace(/\/+$/, "") || "index";
}

function findPages() {
    const pages = [];
    (function walk(dir) {
        for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
            const full = path.join(dir, e.name);
            const rel = path.relative(SITE, full).split(path.sep).join("/");
            if (e.isDirectory()) {
                if (!/^(admin|img|js|css|fonts|node_modules)$/.test(rel)) walk(full);
            } else if (e.name.endsWith(".html") && rel !== "404.html") {
                if (fs.readFileSync(full, "utf8").includes('id="glass-wrapper"')) pages.push({ rel, slug: slugOf(rel) });
            }
        }
    })(SITE);
    return pages.sort((a, b) => a.slug.localeCompare(b.slug));
}

async function capture(browser, page, vp, theme) {
    const ctx = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        deviceScaleFactor: 0.5,
        colorScheme: theme,
    });
    try {
        const p = await ctx.newPage();
        await p.route("**/*", (route) => {
            let host = "";
            try { host = new URL(route.request().url()).hostname; } catch (e) { /* data: etc. */ return route.continue(); }
            return ALLOWED_HOSTS.has(host) || host === new URL(BASE).hostname ? route.continue() : route.abort();
        });
        // Hide the return-to-top button and the phone-only Watch Reels pill before
        // any paint so neither photographs itself into the snapshot.
        await p.addInitScript(() => {
            const s = document.createElement("style");
            s.textContent = "#glass-wrapper,#reel-glass-button{display:none!important}";
            document.documentElement.appendChild(s);
        });
        // `load`, not `networkidle`: analytics pixels and embeds keep connections open.
        await p.goto(`${BASE}/${page.rel}`, { waitUntil: "load", timeout: 30000 });
        await p.waitForLoadState("domcontentloaded").catch(() => {});
        await p.waitForTimeout(400);
        // Walk the page so IntersectionObserver lazy loading fires, then back to top.
        await p.evaluate(async () => {
            const step = window.innerHeight;
            for (let y = 0; y <= document.body.scrollHeight; y += step) {
                window.scrollTo(0, y);
                await new Promise((r) => setTimeout(r, 100));
            }
            window.scrollTo(0, 0);
        });
        // Default visible state: every scroll-fade element shown, every lazy image fetched.
        await p.evaluate(() => {
            document.querySelectorAll(".scroll-fade").forEach((el) => el.classList.add("visible"));
            document.querySelectorAll('img[loading="lazy"]').forEach((img) => { img.loading = "eager"; });
        });
        // The homepage's Instagram row is filled by JS; wait for it only where it exists.
        if (await p.$("#instagram-stills")) {
            await p.waitForFunction(() => document.querySelectorAll("#instagram-stills li").length >= 8, null, { timeout: 15000 })
                .catch(() => console.warn(`    ⚠ ${page.slug}: stills row never populated`));
        }
        await p.evaluate(async () => {
            const settle = Array.from(document.images).map((img) => img.complete ? null
                : new Promise((res) => { img.addEventListener("load", res, { once: true }); img.addEventListener("error", res, { once: true }); }));
            await Promise.race([Promise.all(settle), new Promise((res) => setTimeout(res, 4000))]);
        });
        // A dropped request leaves a broken image that would bake a hole into the picture:
        // retry local images that failed (up to twice) before capturing.
        await p.evaluate(async () => {
            for (let attempt = 0; attempt < 2; attempt++) {
                const broken = Array.from(document.images).filter((img) => img.complete && !img.naturalWidth && img.currentSrc && new URL(img.currentSrc).origin === location.origin);
                if (!broken.length) return;
                await Promise.race([Promise.all(broken.map((img) => new Promise((res) => {
                    img.addEventListener("load", res, { once: true }); img.addEventListener("error", res, { once: true });
                    const src = img.getAttribute("src"); img.removeAttribute("src"); img.setAttribute("src", src);
                }))), new Promise((res) => setTimeout(res, 3000))]);
            }
        });
        await p.waitForTimeout(300);
        const dir = path.join(OUT, page.slug);
        fs.mkdirSync(dir, { recursive: true });
        const out = path.join(dir, `${vp.name}-${theme}.jpg`);
        // Full page: the shader adds scrollY to its sample point, so the picture must cover the whole document.
        // Re-assert the hide rule now that the DOM exists: the style the init script
        // injects before parsing does not survive, and the button would otherwise be
        // caught mid-fade in some pictures.
        await p.addStyleTag({ content: "#glass-wrapper,#reel-glass-button{display:none!important}" });
        await p.waitForTimeout(50);
        const buf = await p.screenshot({ type: "jpeg", quality: 80, fullPage: true });
        if (!buf.length) throw new Error("empty screenshot (page taller than the JPEG limit?)");
        fs.writeFileSync(out, buf);
        return buf.length;
    } finally {
        await ctx.close().catch(() => {});
    }
}

function withTimeout(promise, ms, what) {
    let t;
    return Promise.race([promise, new Promise((_, rej) => { t = setTimeout(() => rej(new Error(`timed out after ${ms / 1000}s: ${what}`)), ms); })])
        .finally(() => clearTimeout(t));
}

(async () => {
    const t0 = Date.now();
    let pages = findPages();
    if (ONLY) { const want = new Set(ONLY.split(",")); pages = pages.filter((p) => want.has(p.slug)); }
    console.log(`Baking glass snapshots from ${BASE}: ${pages.length} pages x ${VIEWPORTS.length * THEMES.length} -> ${path.relative(process.cwd(), OUT) || OUT}`);
    if (!pages.length) { console.warn("⚠ no pages with #glass-wrapper found"); process.exit(STRICT ? 1 : 0); }

    const jobs = [];
    for (const page of pages) for (const vp of VIEWPORTS) for (const theme of THEMES) jobs.push({ page, vp, theme });

    let browser;
    try {
        browser = await chromium.launch();
    } catch (e) {
        console.warn(`⚠ could not launch Chromium, no snapshots baked (buttons fall back to neutral glass): ${e.message}`);
        process.exit(STRICT ? 1 : 0);
    }
    let ok = 0, bytes = 0, skipped = 0; const failed = [];
    let next = 0;
    async function worker() {
        while (next < jobs.length) {
            if (Date.now() - t0 > BUDGET_MS) { skipped = jobs.length - next; next = jobs.length; break; }
            const j = jobs[next++], what = `${j.page.slug}/${j.vp.name}-${j.theme}`;
            try {
                const n = await withTimeout(capture(browser, j.page, j.vp, j.theme), CAPTURE_TIMEOUT_MS, what);
                bytes += n;
                ok++;
            } catch (e) {
                failed.push(what);
                console.warn(`  ⚠ ${what}: ${e.message.split("\n")[0]}`);
            }
        }
    }
    try {
        await Promise.all(Array.from({ length: Math.min(CONCURRENCY, jobs.length) }, worker));
    } finally {
        await browser.close().catch(() => {});
    }
    const mb = (bytes / 1048576).toFixed(1);
    console.log(`Done in ${((Date.now() - t0) / 1000).toFixed(0)}s: ${ok}/${jobs.length} pictures, ${mb} MB total.`);
    if (skipped) console.warn(`⚠ time budget reached, ${skipped} captures not attempted (those fall back to neutral glass)`);
    if (failed.length) console.warn(`⚠ ${failed.length} failed (those pages/sizes fall back to neutral glass): ${failed.join(", ")}`);
    process.exit(STRICT && failed.length ? 1 : 0);
})();
