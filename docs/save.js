const BUILD="f2bc0a36d506d988",PARTS=["ride-3d8e78c0b07084447f7cc759114b26c82540606df7eb09ad41ae0d12aecf93f1.bin","ride-4fdb9234fa159934c7fad512aab07355e203dc28554503c712bb5cd5095ec6de.bin","ride-43c65c4c2088d57bf6f0eee536b43bf7cf1b9e13222d0276c45b76474afc5e2d.bin","ride-a76ceb24fdfe13042f3e4f8fb9e4f814e0783dfb8d9ecebb8883abc2a73825f4.bin","ride-5f241d071120363149f561f53f4161db83039d5f3539d4b0368f66ea404eb026.bin"],encrypted=true,TOTAL=15390660;
// An installed home screen app has its own storage on iOS. Wait for a full,
// verified set on each device before telling the player it is available offline.
const CACHE='ccs-'+BUILD, ENTRY=new URL('./',self.registration.scope).href
const url=name=>new URL(name,ENTRY).href
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE)
 // Never store the login portal as the game.
 for(const item of ['','manifest.webmanifest','icon.png','moto-icon.png','moto-square.png','moto-adventures.png',...PARTS]){
  const target=url(item)
  const part=PARTS.includes(item)
  if(part&&await cache.match(target))continue
  const prior=part?await caches.match(target):null
  const response=prior||await fetch(target,{cache:'no-store',credentials:'same-origin',redirect:'error'})
  if(!response.ok||response.redirected)throw Error('Could not save this ride')
  if(!item&&!(await response.clone().text()).includes('data-release="'+BUILD+'"'))throw Error('Missing game shell')
  if(item&&response.headers.get('content-type')?.includes('text/html'))throw Error('Unexpected response')
  if(PARTS.includes(item)){
   const body=await response.arrayBuffer()
   const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',body)),n=>n.toString(16).padStart(2,'0')).join('')
   if(!item.includes(digest))throw Error('Incomplete city file')
   await cache.put(target,new Response(body,{headers:{'Content-Type':'application/octet-stream'}}))
  }else await cache.put(target,response)
 }
 await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 await self.clients.claim()
 for(const name of await caches.keys())if(name.startsWith('ccs-')&&name!==CACHE)await caches.delete(name)
})()))
self.addEventListener('fetch',event=>{
 const req=event.request,u=new URL(req.url)
 if(req.method!=='GET'||u.origin!==self.location.origin)return
 const main=req.mode==='navigate'&&(['','index.html','play','play.html'].some(item=>url(item)===url(u.pathname)))
 if(!main&&u.searchParams.has('again'))return
 const clean=main?ENTRY:url(u.pathname)
 if(!main&&!['icon.png','moto-icon.png','moto-square.png','moto-adventures.png','manifest.webmanifest',...PARTS].some(p=>url(p)===clean))return
 event.respondWith((async()=>{
   const saved=await (await caches.open(CACHE)).match(clean)
   return saved||fetch(req)
 })())
})
