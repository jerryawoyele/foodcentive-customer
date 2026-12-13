const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict')
const js=fs.readFileSync('app.js','utf8')
const src=js.slice(js.indexOf('let loadingId'),js.indexOf("if(typeof window!=='undefined'){",js.indexOf('let loadingId')))
async function test(event){
 let visible=false,callbacks={},timers={}
 const video={readyState:0,addEventListener:(k,f)=>callbacks[k]=f,removeEventListener:k=>delete callbacks[k]}
 const overlay={querySelector:()=>({}),classList:{remove(){visible=true},add(){visible=false}}}
 vm.runInNewContext(src+";pageLoading(true)",{window:{},$:()=>overlay,main:{querySelector:()=>video,querySelectorAll:()=>[],setAttribute(){},removeAttribute(){}},setTimeout(f,n){timers[n]=f;return n},clearTimeout(n){delete timers[n]}})
 assert(visible);timers[650]();if(event)callbacks[event]();else timers[4500]();await new Promise(setImmediate);assert(!visible)
}
Promise.all(['loadeddata','error',null].map(test)).then(()=>console.log('Ready, failure and timeout passed'))
