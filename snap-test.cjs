const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict')
const js=fs.readFileSync('app.js','utf8')
for(const h of [550,720,900])for(const reduced of [false,true]){
 let r={clientHeight:h,scrollTop:h,scrollHeight:6*h,scrollTo({top,behavior}){assert.equal(behavior,reduced?'instant':'smooth');this.scrollTop=top}}
 let ctx={feedAt:1,$:()=>r,matchMedia:()=>({matches:reduced})}
 vm.runInNewContext(js.slice(js.indexOf('function atBottom'),js.indexOf('function openReview')),ctx)
 for(const n of [1,-1]){ctx.stepFeed(n);ctx.feedAt+=n;assert.equal(r.scrollTop,ctx.feedAt*h)}
}
console.log('Native smooth snapping and reduced motion passed')
