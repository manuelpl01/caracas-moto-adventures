const BUILD="310a2faea36fe7b3",PARTS=["ride-6e3574512d4cf24a0b29b6d2aec4e19a94d5c17cc4401f6279e392f3cb0d005d.bin","ride-0ac7e73fbe774e7323af8adbe8291b0af67e6068a3fcfc4b595a23872f41dcdf.bin","ride-a69e7b67532a83705da529ef2722c62f39f1d468703bb1a4b83d37c061f3a2d3.bin","ride-c0ad7bbc059ae19ad2e6f74a9e50c7659f6ab6498e76cb58f6098f6ca5c3beb9.bin","ride-edb78c39364516f0c9b35d55b0f9c45ae4213423d18422dc16327c26a58a5d5c.bin","ride-77a3f4e6ae36e54b0b7b5be97205b3c6257cffe45a4356edb0057d8e640a3ace.bin"],encrypted=true,TOTAL=18560934;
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
