const BUILD="f5541c74e564fe10",PARTS=["ride-c80d7e4f3aa608b62c5d50261db0485150d1397b5b271b57381a4f1c3a16155b.bin","ride-f06b6f9d63c397fdbad5383a4eccd6bcd01cef99669f0d25634b79d0f295ac57.bin","ride-c19e25a184fbebe1183bcc568a47d0da3abf041eec682a37687091320ef9a24a.bin","ride-d339cbd4498fec1c73e046ad18445bb13c46d3b6f27c8f546fe4e2d256deef1b.bin","ride-aea6c303473c9fdce339df85fe696e1f7b38b6bafd49d73372b49ccc208cb3e5.bin","ride-a48de8046905ccc3fb1084b894ff97004c31b563526473b88805f076c13c4161.bin"],encrypted=true,TOTAL=18560936;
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
