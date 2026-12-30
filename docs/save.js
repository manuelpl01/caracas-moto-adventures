const BUILD="f08d38f3738af435",PARTS=["ride-940705af54489c197645fd31b3f17a90cac8f606753375a97f4d8aab42bbc987.bin","ride-11d9fbb17f814e8843595e3ee85e6747b90b17738e4148f87381971a57440601.bin","ride-3f16c872209794af4b7e3d05dbb21410d8a744e25445d24a7351e3caf20c8e37.bin","ride-c22ebc8ffdffa87581e971c3342630cfef07a046979dc2f563f1f78aacdcec05.bin","ride-a60e54f3b3dd662719b28f3bada9cbefc4db37ea719f6e3034d9cd2724ddfd3a.bin","ride-d78c42537e1409a57d67fa8760971ec3c8b4245aeefcba85e8240e671509b7a5.bin","ride-c5e402436f14b6589e972265cebbff01614e9d0441fbe5e4491adebeb1c219d5.bin"],encrypted=true,TOTAL=20468874;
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
