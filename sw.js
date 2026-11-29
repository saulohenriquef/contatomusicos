// ============================================================================
//  SERVICE WORKER (PWA + MODO OFFLINE) - LISTA DE CONTATOS DE MUSICOS
//  Arquivo: Lista_Contatos_Musicos_sw_v1.js
//  No GitHub: sw.js (na mesma pasta do index.html)
//
//  Estrategia:
//  - Paginas HTML e arquivos JSON de dados (contatos, cidades, atuacoes):
//    network-first (busca sempre a versao mais nova; sem sinal, usa o cache).
//  - Imagens do proprio site (fotos/, logos/, bandeiras/):
//    stale-while-revalidate (abre rapido do cache e atualiza em segundo plano).
//  - Pedidos para Firebase, OpenStreetMap, GitHub API etc.: nunca entram no cache.
// ============================================================================
const CACHE = "contatomusicos-v1";
const INICIAIS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./Lista_Contatos_Musicos_contatos.json",
  "./Lista_Contatos_Musicos_cidades.json",
  "./Lista_Contatos_Musicos_atuacoes.json"
];

self.addEventListener("install", e => {
  self.skipWaiting();
  e.waitUntil(
    caches.open(CACHE).then(c => Promise.allSettled(INICIAIS.map(u => c.add(u))))
  );
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function chaveLimpa(reqUrl){
  const u = new URL(reqUrl);
  u.searchParams.delete("t");
  return u.href;
}

self.addEventListener("fetch", e => {
  const req = e.request;
  if(req.method !== "GET") return;
  const url = new URL(req.url);
  if(url.origin !== self.location.origin) return;

  const p = url.pathname.toLowerCase();
  const ehMidia = /\/(fotos|logos|bandeiras)\//.test(p) || /\.(jpe?g|png|webp|gif|svg)$/.test(p);

  if(ehMidia){
    e.respondWith(
      caches.open(CACHE).then(async cache => {
        const chave = chaveLimpa(req.url);
        const guardado = await cache.match(chave);
        const rede = fetch(req).then(resp => {
          if(resp && resp.ok) cache.put(chave, resp.clone());
          return resp;
        }).catch(() => null);
        return guardado || (await rede) || new Response("", {status: 503});
      })
    );
    return;
  }

  // HTML, JSON e demais recursos do proprio site: network-first com reserva offline
  e.respondWith(
    caches.open(CACHE).then(async cache => {
      const chave = chaveLimpa(req.url);
      try{
        const resp = await fetch(req);
        if(resp && resp.ok) cache.put(chave, resp.clone());
        return resp;
      }catch(err){
        const guardado = await cache.match(chave);
        if(guardado) return guardado;
        if(req.mode === "navigate"){
          const idx = await cache.match(new URL("./index.html", self.location.href).href);
          if(idx) return idx;
        }
        throw err;
      }
    })
  );
});

/*
================================================================
 CHANGELOG
 Arquivo: Lista_Contatos_Musicos_sw_v1.js
 No GitHub: sw.js
================================================================
 v1 - 2026-11-29
   - Primeira versao: Service Worker leve para PWA e modo offline
     da Lista de Contatos de Musicos (network-first para HTML e
     arquivos JSON; cache com atualizacao em segundo plano para
     fotos, logos e bandeiras; ignora chamadas externas como
     Firebase e OpenStreetMap).
================================================================
*/
