const BUILD="a17a955bf39fafb0",PARTS=["ride-9a5a38eebc10f4fe525c4c6fc5635a1b7bd1027c78c6d28c7e3a3b56ab11d0ae.bin","ride-2fba15cf1d9ee81d38a795c5f4ed812e7b80bc2d3937f3c0bc4e058d34d05f8b.bin","ride-701478aed4bf0698f0e01ee43b374d444d14794fca419f6a0f40e15b9707cac0.bin","ride-1fc3ba6cb29548f3c21b06cc54506b41aee525c42dc5199e390a907745941c3d.bin","ride-293ccba3302b3d9c3d652ff08ab9018ff29153b48aeae528feec5394416a19f2.bin"],encrypted=true,TOTAL=15820375;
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
   if(main&&saved&&self.navigator.onLine){
    // Try the latest launcher briefly. Keep the installed version when
    // the network is down, and never replace it with a blocked page.
    try{
     const fast=new AbortController(),timer=setTimeout(()=>fast.abort(),2200)
     const updated=await fetch(ENTRY,{signal:fast.signal,cache:'no-cache',redirect:'error'})
     clearTimeout(timer)
     if(updated.ok&&(await updated.clone().text()).includes('data-release="'))return updated
    }catch{}
   }
   return saved||fetch(req)
 })())
})
