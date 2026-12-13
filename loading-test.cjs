const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
// Run with playwright-core and Chrome installed.
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  for(const width of [360,1280]){
   const page=await browser.newPage({viewport:{width,height:540},isMobile:width<600,hasTouch:true,reducedMotion:'reduce'})
   const videos=new Set(),errors=[]
   page.on('pageerror',e=>errors.push(e.message))
   let release
   const stalled=new Promise(resolve=>release=resolve)
   await page.route('https://example.test/foodcentive-customer/**',async route=>{
    const file=new URL(route.request().url()).pathname.split('/').pop()||'index.html'
    if(/\.(jpg|mp4)$/.test(file)){
     if(file.endsWith('mp4'))videos.add(file)
     await stalled
     return route.abort()
    }
    if(!['index.html','app.js'].includes(file))return route.abort()
    await route.fulfill({path:file})
   })
   const firstVideo=page.waitForRequest(req=>req.url().endsWith(".mp4"),{timeout:10000})
   await page.goto('https://example.test/foodcentive-customer/',{waitUntil:'domcontentloaded'})
   await firstVideo; await page.waitForSelector("video[src]",{state:"attached"})
   await page.waitForTimeout(100); assert.equal(videos.size,1)
   assert.equal(await page.locator('video[src]').count(),1)
   for(const i of [1,2,3,0]){
    await page.locator('nav button').nth(i).click({timeout:2000})
    assert.equal(await page.locator('nav button').nth(i).getAttribute('aria-current'),'page')
    if(i===1)assert.equal(await page.locator('.card img').first().getAttribute('loading'),'lazy')
    if(i!==0){
     await page.evaluate(()=>{document.querySelector('main').style.minHeight='200vh';scrollTo(0,350)})
     await page.waitForTimeout(100)
     assert(await page.evaluate(()=>scrollY>0))
     assert.equal((await page.locator('header').boundingBox()).y,0)
     await page.evaluate(()=>document.querySelector('main').style.minHeight='')
    }
   }
   release()
   await page.waitForTimeout(150)
   assert.deepEqual(errors,[])
   await page.close()
   console.log(width,'Navigation and sticky header passed with media stalled')
  }
 }finally{await browser.close()}
})()
