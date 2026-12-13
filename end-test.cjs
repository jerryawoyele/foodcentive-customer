const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict')
const s=fs.readFileSync('app.js','utf8')
for(const store of [false,true]){
 let note={},events={},classes=new Set(),timer,steps=0
 const feed={parentElement:{querySelector:()=>note},classList:{add:k=>classes.add(k),remove:k=>classes.delete(k)},addEventListener:(k,f)=>events[k]=f,scrollTop:0,clientHeight:640,scrollHeight:store?640:3840,scrollTo(){steps++}}
 const ctx={feed,store,lower(){},setTimeout(f){timer=f;return 1},clearTimeout(){},$:()=>feed,feedAt:0,matchMedia:()=>({matches:false})}
 vm.runInNewContext(s.slice(s.indexOf('function atBottom'),s.indexOf('function openReview'))+';bindFeedEnd(feed,store)',ctx)
 if(!store){ctx.stepFeed(1);assert.equal(steps,1);assert(!classes.size);feed.scrollTop=3200}
 const end=feed.scrollTop
 ctx.stepFeed(1);assert.equal(note.textContent,store?'No reviews left':'No videos left');assert(classes.has('bouncing'));timer();assert(!classes.size);assert.equal(note.textContent,'')
 events.touchstart({touches:[{clientX:50,clientY:190}]});events.touchmove({touches:[{clientX:51,clientY:120}]});assert(classes.size);timer();assert.equal(feed.scrollTop,end);assert(!classes.size)
}
console.log('Both feed boundaries passed wheel and touch simulations')
