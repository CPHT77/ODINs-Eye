import { defineConfig, type Plugin } from "vite";

/** Writes sw.js, which keeps the app and the data last seen for offline use. */
function serviceWorker(): Plugin {
  return {
    name: "odins-eye-sw",
    generateBundle(_o, bundle) {
      const files = Object.keys(bundle).filter((f) => !f.endsWith(".map"));
      const shell = ["./", "manifest.webmanifest", "icons/icon-192.png", "data/base.json", "data/places.json", ...files];
      const version = files.join("|").split("").reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7).toString(36);
      this.emitFile({ type: "asset", fileName: "sw.js", source: `
const SHELL="odins-eye-${version}",DATA="odins-eye-data";
self.addEventListener("install",e=>e.waitUntil(caches.open(SHELL).then(c=>c.addAll(${JSON.stringify(shell)})).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n!==SHELL&&n!==DATA).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
// Data files carry a version in their name: once a new one is in, the older ones go.
const stem=u=>u.replace(/\\.[0-9a-f]{10}\\.json$/,"");
const drop=async(c,url)=>{const s=stem(url);if(s!==url)for(const k of await c.keys())if(k.url!==url&&stem(k.url)===s)c.delete(k)};
// The network first, so that data is never older than it has to be; the last copy when offline.
const fresh=async(req,name)=>{const c=await caches.open(name);try{const r=await fetch(req);if(r.ok){await c.put(req,r.clone());drop(c,req.url)}return r}catch(x){const old=await caches.match(req,{ignoreSearch:true,ignoreVary:true});if(old)return old;throw x}};
self.addEventListener("fetch",e=>{const u=new URL(e.request.url);if(e.request.method!=="GET"||u.origin!==location.origin)return;
if(u.pathname.includes("/assets/"))e.respondWith(caches.match(e.request,{ignoreVary:true}).then(r=>r||fetch(e.request)));
else e.respondWith(fresh(e.request,u.pathname.includes("/data/")?DATA:SHELL))});
` });
    },
  };
}

export default defineConfig({
  root: "web",
  base: "./",
  build: { outDir: "../dist", emptyOutDir: true, target: "es2022", chunkSizeWarningLimit: 1500 },
  plugins: [serviceWorker()],
});
