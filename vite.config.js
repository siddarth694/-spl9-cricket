import { startupPreloadPaths } from "./src/utils/startupPreload.js";
import { defineConfig } from "vite";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createHash } from "node:crypto";

function offlineTestCache() {
  return {
    name: "spl-offline-test-cache",
    apply: "build",
    closeBundle() {
      const root = resolve("dist-offline-test");
      const files = readdirSync(root, {recursive: true, withFileTypes: true})
        .filter(entry => entry.isFile())
        .map(entry => resolve(entry.parentPath || entry.path, entry.name))
        .filter(path => !path.endsWith("spl-offline-test-sw.js") && !path.endsWith(".map"))
        .sort();
      const hash = createHash("sha256");
      for (const path of files) hash.update(readFileSync(path));
      const urls = files.map(path => "/" + path.slice(root.length + 1).replaceAll("\\", "/"));
      const worker = `const CACHE = ${JSON.stringify("spl-offline-test-" + hash.digest("hex").slice(0, 16))};
const ASSETS = ${JSON.stringify(urls)};
self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)));
});
self.addEventListener("activate", event => {
  event.waitUntil(self.clients.claim());
});
self.addEventListener("fetch", event => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin) return;
  if (event.request.mode === "navigate") {
    event.respondWith(fetch(event.request).catch(() => caches.open(CACHE).then(cache => cache.match("/index.html"))));
  } else if (ASSETS.includes(url.pathname)) {
    event.respondWith(caches.open(CACHE).then(cache => cache.match(url.pathname)).then(response => response || fetch(event.request)));
  }
});`;
      writeFileSync(resolve(root, "spl-offline-test-sw.js"), worker);
    }
  };
}

function productionScoringCache() {
  return {name: "spl-production-scoring-cache", apply: "build", closeBundle() {
    const root = resolve("dist");
    const paths = readdirSync(root, {recursive:true, withFileTypes:true})
      .filter(e => e.isFile()).map(e => resolve(e.parentPath || e.path,e.name))
      .filter(p => !p.endsWith("spl-scoring-sw.js") && !p.endsWith(".map")).sort();
    const hash = createHash("sha256");
    for (const p of paths) hash.update(readFileSync(p));
    const assets = paths.map(p => "/-spl9-cricket/" + p.slice(root.length+1).replaceAll("\\", "/"));
    const worker = `const CACHE=${JSON.stringify("spl-scoring-"+hash.digest("hex").slice(0,16))};
const ASSETS=${JSON.stringify(assets)};
self.addEventListener('install', e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS))));
self.addEventListener('activate', e=>e.waitUntil((async()=>{await self.clients.claim(); for(const key of await caches.keys()) if(key.startsWith('spl-scoring-')&&key!==CACHE) await caches.delete(key);})()));
self.addEventListener('fetch', e=>{
 const u=new URL(e.request.url);
 if(e.request.method!=='GET'||u.origin!==self.location.origin||!u.pathname.startsWith('/-spl9-cricket/'))return;
 if(e.request.mode==='navigate') e.respondWith(fetch(e.request).catch(()=>caches.open(CACHE).then(c=>c.match('/-spl9-cricket/index.html')).then(r=>r||Response.error())));
 else if(ASSETS.includes(u.pathname)) e.respondWith(caches.open(CACHE).then(c=>c.match(u.pathname)).then(r=>r||fetch(e.request)));
});`;
    writeFileSync(resolve(root,"spl-scoring-sw.js"),worker);
  }};
}

import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

function startupPreload(base) {
  return {name: "spl-startup-preload", apply: "build", transformIndexHtml: {order: "post", handler(html, ctx) {
    if (!ctx.bundle) return html;
    const paths = startupPreloadPaths(ctx.bundle, base);
    return [{tag:"script", injectTo:"head", children:`(()=>{const paths=${JSON.stringify(paths)};const route=location.hash.startsWith('#/')?location.hash.slice(1).split('?')[0]:location.pathname.replace(/^\\/-spl9-cricket(?=\\/|$)/,'');const group=/^\\/matches\\/[^/]+\\/live\\/?$/.test(route)?'live':(!route||route==='/'||route==='/index.html')?'home':'other';for(const href of paths[group]){const link=document.createElement('link');link.rel='modulepreload';link.href=href;document.head.appendChild(link);}})();`}];
  }}};
}

export default defineConfig(({ mode }) => ({
  base: mode === "github" ? "/-spl9-cricket/" : "/",

  plugins: [
    react(),
    tailwindcss(),
    startupPreload(mode === "github" ? "/-spl9-cricket/" : "/"),
    ...(mode === "offline-test" ? [offlineTestCache()] : []),
    ...(mode === "github" ? [productionScoringCache()] : [])
  ],

  build: mode === "offline-test" ? { outDir: "dist-offline-test" } : mode === "android" ? { outDir: "dist-android" } : {},

  server: {
    host: "localhost",
    port: 5175,
    strictPort: true,
    watch: { ignored: ["**/.wrangler/**", "**/Phase22*Report.json"] }
  }
}));