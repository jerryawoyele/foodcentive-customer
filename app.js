function seed(){
let brands=['Ember Kitchen','Stack House','Wrap District','Slice Club','Suya Spot','Leaf & Lime'].map((name,i)=>({name,active:i+1}))
let menu=['Smoky Jollof & Chicken','Double Smash Burger','Chicken Shawarma','Pepperoni Pizza','Spicy Beef Suya','Avocado Chicken Bowl'].map((name,i)=>({name,pic:i,b:i,rating:[4.9,4.8,4.7,4.8,4.9,4.7][i],time:[20,15,20,25,20,15][i],price:[5500,6200,3500,8500,4200,5800][i],desc:['Party jollof, flame-grilled chicken and sweet fried plantain.','Two seared beef patties, cheddar, pickles and house sauce.','Grilled chicken, crunchy slaw and garlic sauce in warm flatbread.','Stone-baked crust, mozzarella and spicy pepperoni.','Beef skewers with peanut yaji, red onion and tomatoes.','Grilled chicken, avocado, fresh greens and lime dressing.'][i]}))
let camps={};for(let id=1;id<=6;id++)camps[id]={id,pool:100000,rpm:500,name:'Taste & Tell'}
let samples=['The rice tastes properly smoky. Get extra plantain!','Crispy edges, soft bun. Worth the mess.','The garlic sauce made this wrap.','Big slices with a lovely thin crust.','Ask for extra onions and yaji.','Fresh greens and a generous scoop of avocado.'].map((review,i)=>({review,i,alias:['Tomi','Ade','Chi','Jo','Amy','Ben'][i],views:[42400,27100,18300,15000,13000,11600][i]}))
return {brands,menu,camps,samples,orders:[],cart:{},saved:[],area:0}}
const clipURL=n=>'/reel'+n+'.mp4'
const $=s=>document.querySelector(s), main=$('main'),modal=$('dialog'),money=n=>'₦'+n.toLocaleString('en-NG',{maximumFractionDigits:2}),esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const paths={logo:'M2 17h20M4 14a8 8 0 0 1 16 0ZM12 6V3m-2 0h4M6 20h12',pin:'M20 10q0 5-8 12Q4 15 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',bag:'M4 7h16l1 14H3ZM8 10V6a4 4 0 0 1 8 0v4',heart:'M12 21 3 12C-2 5 7 0 12 6c5-6 14-1 9 6Z',plus:'M5 12h14M12 5v14',right:'M4 12h16m-7-7 7 7-7 7',left:'M20 12H4m7 7-7-7 7-7',search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0m-2 5 6 6',clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',all:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',rice:'M2 11h20q-2 10-10 10T2 11M5 10q0-7 7-5 7-2 7 5',burger:'M3 10a9 7 0 0 1 18 0ZM2 14h20M3 17h18l-2 4H5z',pizza:'M3 5q9-5 18 0L12 22ZM5 9q7-4 14 0M11 11h1m2 3h.1',wrap:'M5 8q1-9 7-4 7-3 7 5l-4 12H9ZM6 9l11 6M9 17l10-8',grill:'M3 21 21 3M4 15l5 5 3-3-5-5zM10 9l5 5 4-4-5-5z',salad:'M4 18Q0 5 21 3q0 20-17 15ZM3 21 15 9'}
const I=(k,f=false)=>'<svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" fill="'+(f?'currentColor':'none')+'"><path d="'+paths[k]+'"/></svg>'
const cats=['All meals','Rice','Burgers','Shawarma','Pizza','Suya','Salads'],icons=['all','rice','burger','wrap','pizza','grill','salad'],nav=['Discover','Trending','Orders','Profile'],areas=['Yaba','Surulere','Ikeja','Lekki'],steps=['Order received','Preparing meal','Out for delivery','Delivered']
let d,rev=0,tab=1,cat=0,q='',slide=0,shop=-1,sort=0,timer,busy=false
const btn=(t,a,c='pill')=>'<button class="'+c+'" onclick="'+a+'">'+t+'</button>',img=n=>'<img src="/dish'+n+'.jpg" alt="'+esc(cats[n+1])+'">',M=i=>d.menu[i],B=i=>d.brands[M(i).b],qty=()=>Object.values(d.cart).reduce((a,b)=>a+b,0),total=()=>Object.keys(d.cart).reduce((a,i)=>a+M(i).price*d.cart[i],0)
function toast(x){clearTimeout(timer);$('#toast').textContent=x;timer=setTimeout(()=>$('#toast').textContent='',2600)}
function pop(title,s){modal.className=["Delivery area","Sort meals"].includes(title)?"picker":"";modal.innerHTML='<div class=row><h2>'+title+'</h2>'+btn('✕','modal.close()','circle')+'</div>'+s;if(!modal.open)modal.showModal();modal.scrollTop=0}
modal.onclick=e=>{if(e.target!==modal)return;const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()}

function go(t=0,s=-1,reviewStore=-1){lower();modal.close();collection=null;favourites=false;filterStore=-1;onlyPosts=false;if(reviewStore>=0){filterStore=reviewStore;collection=reviews(reviewStore)}tab=t;shop=s;q='';cat=0;render();pageLoading();scrollTo({top:0,behavior:'smooth'})}
Object.assign(paths,{trend:'M4 19 11 12l4 4 6-10M14 6h7v7',orders:'M5 3h14v18l-3-2-4 2-4-2-3 2zM9 8h6M9 12h6',person:'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21a8 7 0 0 1 16 0Z'})
const downIcon='<svg class="downIcon" aria-hidden="true" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="M3 5.5 8 10.5 13 5.5"/></svg>'
function head(){$('header').innerHTML=btn(I('logo')+'FoodCentive','go(1)','brand')+btn(I('pin')+'<span>'+areas[d.area]+', Lagos</span>'+downIcon,'locationBox()','loc')+'<nav aria-label="Main navigation">'+[1,0,2,3].map(i=>`<button type="button" onclick="go(${i})" ${i===tab?'class="on" aria-current="page"':''}><span class="navicon">${I(["search","trend","orders","person"][i])}</span><span class="navlabel">${nav[i]}</span></button>`).join('')+'</nav>'+btn(I('bag')+'<span class=bagtext>Bag</span> '+qty(),'bag()','pill dark')}
function locationBox(){pop('Delivery area',areas.map((a,i)=>btn(a+', Lagos '+(i===d.area?'✓':''),'d.area='+i+';save();modal.close();render()','panel wide')).join(''))}
function render(){lower();head();if(tab===1)return reviewHome();if(tab===2)return orders();if(tab===3)return profile()
main.innerHTML=(shop>=0?storeHeader(shop):'')+'<div class=tools><div class=search>'+I('search')+'<input type=search placeholder="Search meals or restaurants" aria-label="Search meals or restaurants" value="'+esc(q)+'" oninput="q=this.value;list()"></div><div class=scroll id=chips></div></div><div id=list></div>';list()}
function list(){$('#chips').innerHTML=cats.map((x,i)=>btn(I(icons[i])+x,'cat='+i+';list()','pill '+(cat===i?'dark':''))).join('')+btn(I('heart',favourites)+' Favourites','favourites=!favourites;list()','pill '+(favourites?'dark':''))
let items=d.menu.map((m,i)=>i).filter(i=>(shop<0||M(i).b===shop)&&(!favourites||d.saved.includes(i))&&(!cat||cat===M(i).pic+1)&&(M(i).name+' '+B(i).name).toLowerCase().includes(q.toLowerCase().trim()))
let popularity=new Map()
for(const o of [...d.samples,...d.orders.filter(x=>x.post&&x.views!=null&&d.camps[x.cid]?.closed)])popularity.set(o.i,(popularity.get(o.i)||0)+o.views)
const stores=[...new Set(items.map(i=>M(i).b))]
const directory=shop<0&&!favourites&&stores.length?`<section class=directory><div class=row><h2>Stores near you</h2><small>${stores.length} in ${areas[d.area]}</small></div><div class=shops>${stores.map(storeTile).join('')}</div></section>`:''
if(!sort&&shop<0&&!favourites)items.sort((a,b)=>(popularity.get(b)||0)-(popularity.get(a)||0))
if(sort)items.sort((i,j)=>sort===1?M(i).price-M(j).price:M(i).time-M(j).time)
$('#list').innerHTML=directory+'<section class=foodList><div class=row><h2>'+(q?'Matching foods':shop>=0?'Menu':favourites?'Favourites':'Popular foods')+'</h2>'+btn('<span>'+[shop<0&&!favourites?'Most viewed':'Recommended','Lowest price','Fastest'][sort]+'</span>'+downIcon,'chooseSort()','sortMenu')+'</div><div class=grid>'+items.map(card).join('')+'</div>'+(!items.length?'<p>No meals here yet.</p>'+btn('Explore all meals','go()'):'')+'</section>'}
function storeTile(b){
 const name=d.brands[b].name,menu=d.menu.filter(m=>m.b===b),eta=Math.min(...menu.map(m=>m.time))
 const initials=name.split(/\s+/).filter(x=>x!=='&').map(x=>x[0]).join('').slice(0,2)
 return `<button class="storeTile tone${b%6}" onclick="go(0,${b})"><span class=seal aria-hidden=true>${esc(initials)}</span><span class=storeInfo><strong>${esc(name)}</strong><small>★ ${menu[0].rating} &nbsp; · &nbsp; ${eta}–${eta+10} min</small></span><span class=enter aria-hidden=true>↗</span></button>`
}
function chooseSort(){pop('Sort meals',[shop<0&&!favourites?'Most viewed':'Recommended','Lowest price','Fastest'].map((x,i)=>btn(x,'sort='+i+';modal.close();list()','panel wide')).join(''))}
function card(i){let m=M(i),fav=d.saved.includes(i);return `<article class=card><div class=photo><button onclick="detail(${i})">${img(m.pic)}</button><button aria-label="Save ${esc(m.name)}" aria-pressed="${fav}" class="circle save ${fav?'liked':''}" onclick="favorite(${i})">${I('heart',fav)}</button><span>${I('clock')} ${m.time}–${m.time+10} min</span></div><div class=row><button onclick="detail(${i})"><h3>${esc(m.name)}</h3></button><strong>★ ${m.rating}</strong></div><button onclick="go(0,${m.b})"><small>${esc(B(i).name)} ↗</small></button><div class=row><b>${money(m.price)}</b><button class=circle aria-label="Add to bag" onclick="add(${i})">${I('plus')}</button></div></article>`}
function favorite(i){d.saved=d.saved.includes(i)?d.saved.filter(x=>x!==i):[...d.saved,i];save();list()}
function detail(i){let m=M(i);pop(esc(m.name),'<div class=photo>'+img(m.pic)+'</div><p>'+esc(m.desc)+'</p>'+btn(esc(B(i).name)+' · View store & reviews ↗','go(0,'+m.b+')','orange')+'<p>'+m.time+'–'+(m.time+10)+' min · '+money(fee())+' delivery</p>'+btn('Add to bag · '+money(m.price),'add('+i+',true)','pill hot wide'))}
function add(i,open=false){if(B(i).status==='Paused')return pop('Ordering paused','Please try again later.');if(qty()&&M(Object.keys(d.cart)[0]).b!==M(i).b){pop('Start a new bag?','<p>Each delivery comes from one restaurant. Replace your current bag?</p>'+btn('Replace bag','d.cart={};add('+i+',true)','pill hot'));return}d.cart[i]=(d.cart[i]||0)+1;save();head();if(open)bag();else toast('Added to bag')}
function change(i,v){if(!(d.cart[i]+=v))delete d.cart[i];save();head();bag()}
const fee=()=>[1000,1300,1500,1800][d.area]
function bag(){if(!qty())return pop('Your bag','<p>Your bag is empty.</p>'+btn('Find a meal','go()','pill hot'))
pop('Your bag',Object.keys(d.cart).map(i=>`<div class=row><img class=thumb src="/dish${M(i).pic}.jpg"><div style="flex:1">${esc(M(i).name)}<p>${money(M(i).price*d.cart[i])}</p></div><div class=line>${btn('−','change('+i+',-1)','circle')}${d.cart[i]}${btn('+','change('+i+',1)','circle')}</div></div>`).join('')+'<form onsubmit="checkout(event)"><label>Delivery address · '+areas[d.area]+'<input required name=address value="'+esc(d.profile?.addresses?.[d.area]||'')+'" placeholder="Use a sample street address" maxlength=120 pattern=".*\\S.*"></label><label>Instructions<input name=note maxlength=100 placeholder="Optional"></label><p>Meals '+money(total())+' · Delivery '+money(fee())+'</p><p>Demo checkout · No charge or actual dispatch</p><button class="pill hot wide">Place order · '+money(total()+fee())+'</button></form>')}
function checkout(e){e.preventDefault();if(B(Object.keys(d.cart)[0]).status==='Paused')return pop('Ordering paused','Please try again later.');let i=+Object.keys(d.cart)[0],b=M(i).b;d.orders.unshift({b,i,items:Object.keys(d.cart).map(j=>d.cart[j]+' × '+M(j).name).join(', '),cost:total()+fee(),...Object.fromEntries(new FormData(e.target)),area:areas[d.area],stage:0,placed:Date.now(),id:d.orders.length+1,cid:d.brands[b].active});d.cart={};save();go(2)}

let favourites=false,orderBy='views',filterStore=-1,onlyPosts=false
function allReviews(){
 let arr=[...d.orders.filter(o=>o.post&&o.views!=null&&d.camps[o.cid]?.closed),...d.samples]
 return arr.filter(o=>(filterStore<0||M(o.i).b===filterStore)&&(!onlyPosts||o.post)&&(o.alias+' '+o.review+' '+M(o.i).name+' '+B(o.i).name).toLowerCase().includes(q.trim().toLowerCase())).sort((a,b)=>orderBy==='views'?b.views-a.views:(b.id||0)-(a.id||0))
}
let collection=null,feedAt=0
function resetReviews(){collection=null;filterStore=-1;onlyPosts=false;q='';orderBy='views';reviewHome()}
function sampleClip(n){
return '<video loop playsinline muted preload="metadata" aria-label="Sample food reel" src="'+clipURL(n)+'"></video><button class="playback" aria-label="Pause clip" onclick="toggleClip(this)"></button><span class="buffer" role="status" aria-label="Loading video"></span><div class="track"><i></i></div>'
}
function toggleClip(button){if(raised){lower();return}
 let v=button.previousElementSibling
 if(v.paused){v.dataset.stopped='';v.play().catch(()=>button.classList.add('paused'))}else{v.dataset.stopped='yes';v.pause()}
}
function activeClip(){
 if(typeof window==='undefined')return
 let feed=$('#reels')
 if(!feed)return
 Array.from(feed.children).forEach((el,i)=>{
 let v=el.querySelector('video')
 if(!v)return
 let button=el.querySelector('.playback')
 if(i!==feedAt||document.hidden||modal.open){el.classList.remove('loadingVideo');v.pause();return}
 el.classList.toggle('loadingVideo',v.readyState<2&&!v.error&&!v.dataset.stopped)
 v.onwaiting=()=>{if(!v.paused)el.classList.add('loadingVideo')}
 v.oncanplay=v.onplaying=v.onerror=v.onloadeddata=()=>el.classList.remove('loadingVideo')
 v.muted=true
 v.ontimeupdate=()=>{el.querySelector('.track i').style.width=(100*v.currentTime/(v.duration||6))+'%'}
 v.onpause=()=>{el.classList.remove("loadingVideo");button.classList.add('paused');button.ariaLabel='Play clip'}
 v.onplay=()=>{button.classList.remove('paused');button.ariaLabel='Pause clip'}
 if(!v.dataset.stopped&&v.paused)v.play().catch(()=>{el.classList.remove('loadingVideo');button.classList.add('paused');button.ariaLabel='Play clip'})
 })
}
if(typeof window!=='undefined'){
document.addEventListener('visibilitychange',activeClip)
new MutationObserver(activeClip).observe(modal,{attributes:true,attributeFilter:['open']})
}
function reviewHome(){
 main.innerHTML=`<div class=discover><div class=stage>${filterStore>=0?btn(I("left")+" Back","go(0,"+filterStore+")","feedBack"):""}<div class="feedEnd" role="status" aria-live="polite"></div><div id=reels tabindex=0 aria-label="Review feed"></div><div class=rocker><button class=circle aria-label="Previous review" onclick="stepFeed(-1)">↑</button><small id=position></small><button class=circle aria-label="Next review" onclick="stepFeed(1)">↓</button></div></div></div>`
 reviewList()
}
function reviewList(){
 let a=collection||allReviews(),r=$('#reels');feedAt=0
 r.innerHTML=a.map((o,i)=>`<section class=reel>${img(M(o.i).pic).replace('<img ','<img class="ambient" aria-hidden="true" ')}${o.post?img(M(o.i).pic):sampleClip(M(o.i).pic)}<div class="reelbar"><button class=kitchen aria-expanded=false onclick="postDetails(${i})"><span>${esc(B(o.i).name)}</span><svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 13l6-6 6 6"/></svg></button>${btn('Order · '+money(M(o.i).price),'orderLift('+o.i+',false,'+i+')','pill')}</div><div class=lift id=lift-${i} inert></div></section>`).join('')||(filterStore>=0?'<div class=panel style="margin-top:80px">No video reviews yet.</div>':'<div class=panel>No matching stories.<p>Video links appear after verified campaigns close.</p>'+btn('Show all reviews','resetReviews()')+'</div>')
 r.scrollTop=0
 r.onscroll=()=>{let old=feedAt;feedAt=Math.round(r.scrollTop/(r.clientHeight||1));if(old!==feedAt){lower();activeClip()};$('#position').textContent=a.length?(feedAt+1)+' / '+a.length:'—'}
 r.onscroll();activeClip()

 $('.rocker').hidden=a.length<2
 if(a.length&&typeof window!=='undefined')bindFeedEnd(r,filterStore>=0)

}
let raised=null
function lower(){
 if(!raised)return
 const panel=raised;raised=null
 panel.className='lift';panel.inert=true
 if(panel.parentElement){
 panel.parentElement.classList.remove('expanded')
 panel.parentElement.querySelector('.kitchen')?.setAttribute('aria-expanded','false')
 }
}
function lift(index,title,body){
 const panel=$('#lift-'+index)
 if(!panel)return
 if(raised!==panel)lower()
 raised=panel
 panel.innerHTML=`<div class=liftTop><h3>${esc(title)}</h3><button aria-label="Collapse details" onclick="lower()">${downIcon}</button></div>${body}`
 panel.inert=false
 if(panel.parentElement){
 panel.parentElement.classList.add('expanded')
 panel.parentElement.querySelector('.kitchen')?.setAttribute('aria-expanded','true')
 }
 panel.className='lift up'
}
function orderLift(i,featured=false,index=feedAt){
 const m=M(i)
 lift(featured?'feature':index,m.name,`<div class=foodline><div><strong>${esc(B(i).name)}</strong><small>${m.time}–${m.time+10} min · ${money(fee())} delivery</small></div></div><p>${esc(m.desc)}</p><div class=options>${btn('View menu','go(0,'+m.b+')','pill')}${btn('Add · '+money(m.price),'lower();add('+i+',true)','pill orderNow')}</div>`)
}
function postDetails(index,featured=false){
 const o=(featured?reviews(-1):(collection||allReviews()))[index]
 if(!o)return
 const m=M(o.i),store=B(o.i)
 lift(featured?'feature':index,store.name,`<small>${esc(o.alias)} · ${o.views.toLocaleString()} views · ${o.post?'Incentivised':'Sample story'}</small>
 <q>${esc(o.review)}</q>
 ${o.post?'<a target="_blank" rel="noopener" href="'+esc(o.post)+'">Watch original video ↗</a>':featured?btn('Play sample story ↗','openReview('+index+',false)','') :''}
 <div class=options>${btn('Menu','go(0,'+m.b+')','pill')}<button class="pill" aria-label="Favourite meal" onclick="likeMeal(${o.i})"><span data-meal="${o.i}">${I('heart',d.saved.includes(o.i))}</span></button>${btn('Order · '+money(m.price),'orderLift('+o.i+','+featured+','+index+')','pill orderNow')}</div>`)
}
if(typeof window!=='undefined'){
 window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!modal.open)lower()})
 document.addEventListener('click',e=>{if(raised&&!e.composedPath().some(el=>el.matches?.('.lift,.reelbar,.playback,.lead,.ticket')))lower()})
}
function wheelGesture(){
 let last=-Infinity,total=0,dir=0,trigger=-Infinity,prior=0
 return (delta,time)=>{
  const amount=Math.abs(delta),gap=time-last
  if(!amount)return 0
  const renewed=time-trigger>230&&prior<=2&&amount>=7
  const reverse=dir&&Math.sign(delta)!==dir&&amount>=5&&time-trigger>95
  if(gap>135||renewed||reverse){dir=0;total=0}
  last=time;prior=amount
  if(dir)return 0
  total+=delta
  if(Math.abs(total)<5)return 0
  trigger=time;dir=Math.sign(total)
  return dir
 }
}
function likeMeal(i){d.saved=d.saved.includes(i)?d.saved.filter(x=>x!==i):[...d.saved,i];save();document.querySelectorAll('[data-meal="'+i+'"]').forEach(b=>{let on=d.saved.includes(i);b.classList.toggle('liked',on);b.innerHTML=I('heart',on)})}
function atBottom(r){return r.scrollTop+r.clientHeight>=r.scrollHeight-2}
function bindFeedEnd(r,store){
 const note=r.parentElement.querySelector('.feedEnd')
 const label=store?'No reviews left':'No videos left'
 let timer=null,start=null
 r.cancelBounce=()=>{
  clearTimeout(timer);timer=null
  r.classList.remove('bouncing');note.textContent=''
 }
 r.bounce=()=>{
  if(timer!==null||!atBottom(r))return
  lower()
  note.textContent=label
  r.classList.add('bouncing')
  timer=setTimeout(r.cancelBounce,1350)
 }
 r.addEventListener('touchstart',e=>{
  start=e.touches.length===1&&atBottom(r)?e.touches[0]:null
 },{passive:true})
 r.addEventListener('touchmove',e=>{
  if(!start||e.touches.length!==1){start=null;return}
  const dy=start.clientY-e.touches[0].clientY,dx=start.clientX-e.touches[0].clientX
  if(dy>8&&dy>Math.abs(dx)&&e.cancelable)e.preventDefault()
  if(dy>28&&dy>Math.abs(dx)){r.bounce();start=null}
  else if(dy< -8){r.cancelBounce();start=null}
 },{passive:false})
 for(const type of ['touchend','touchcancel'])r.addEventListener(type,()=>{start=null},{passive:true})
 r.addEventListener('scroll',()=>{if(timer!==null&&!atBottom(r))r.cancelBounce()},{passive:true})
}
function stepFeed(n){
 const r=$('#reels')
 if(!r||!r.clientHeight)return
 if(n>0&&atBottom(r)){r.bounce?.();return}
 if(n<0)r.cancelBounce?.()
 r.scrollTo({top:(feedAt+n)*r.clientHeight,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
}
function openReview(k,all,b=-1){
 let a=all?allReviews():reviews(b);go(1);collection=a;if(!all&&b>=0){filterStore=b;reviewHome()}else reviewList();$('#reels').scrollTop=k*$('#reels').clientHeight
}
if(typeof window!=='undefined'){

window.addEventListener('keydown',e=>{if(tab!==1||modal.open||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;if(['ArrowDown','ArrowUp','PageDown','PageUp'].includes(e.key)){e.preventDefault();stepFeed(e.key.endsWith('Down')?1:-1)}})
const gesture=wheelGesture()
window.addEventListener('wheel',e=>{
 if(tab!==1||modal.open||e.ctrlKey||e.metaKey||Math.abs(e.deltaY)<Math.abs(e.deltaX))return
 e.preventDefault()
 const n=gesture(e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?window.innerHeight:1),e.timeStamp)
 if(n)stepFeed(n)
},{passive:false})
}

const entries=c=>d.orders.filter(o=>o.cid===c.id&&o.post),paid=(c,o)=>{let sum=entries(c).reduce((a,x)=>a+x.views,0);return o.views*Math.min(c.rpm/1000,c.pool/(sum||1))}
function orders(){main.innerHTML='<h2>My orders</h2><p>Demo rewards earned · '+money(d.orders.reduce((a,o)=>a+(o.reward||0),0))+'</p>'+(d.orders.length?d.orders.map((o,j)=>{let c=d.camps[o.cid];return `<article class=panel><div class=row><h3>#${o.id} · ${esc(d.brands[o.b].name)}</h3><b>${money(o.cost)}</b></div><p>${esc(o.items)}<br>${esc(o.address)}, ${o.area} · ${esc(o.note)}</p><div class=row><b>${steps[o.stage]}</b>${o.stage<3?'<small>Demo delivery in progress</small>':btn('Visit store','go(0,'+o.b+')')}</div><progress max=4 value=${o.stage+1}></progress>${o.stage!==3||!c?'':o.post?'<p>Video submitted · '+(o.views==null?'Awaiting verification':o.views+' eligible views · '+(c.closed?'Settled ':'Estimated ')+money(paid(c,o)))+'</p>':c.closed?'<p>Campaign ended</p>':'<div class=sticker><small>PACKAGE STICKER · '+esc(d.brands[o.b].name)+'</small><h3>How was your meal?</h3>'+btn('Simulate QR scan ↗','invite('+j+')','pill hot')+'</div>'}</article>`}).join(''):'<p>Your first order will appear here.</p>'+btn('Explore meals','go()'))}
function invite(j){if(d.orders[j].stage!==3||d.orders[j].post)return;let c=d.camps[d.orders[j].cid];pop(esc(c.name),`<p>${money(c.pool)} pool · Up to ${money(c.rpm)} per 1,000 verified views. If claims exceed the pool, payouts scale proportionally at close.</p><form onsubmit="submitReview(event,${j})">Share an honest public video, including disclosure of the incentive. Critical reviews qualify too.<label>Instagram, TikTok or YouTube link<input required type=url name=link placeholder="https://…"></label><label>Screen name<input required maxlength=30 name=alias value="${esc(d.profile?.alias||'')}"></label><label>Review<textarea required maxlength=250 name=review></textarea></label><label><input type=checkbox required style="width:auto"> I own this video, disclosed the incentive and agree to feature it on this store.</label><p id=err></p><button class="pill hot">Submit video</button></form>`)}
function submitReview(e,j){e.preventDefault();if(d.orders[j].stage!==3||d.orders[j].post)return;let f=Object.fromEntries(new FormData(e.target)),u=new URL(f.link);if(u.protocol!=='https:'||!/(^|\.)(tiktok\.com|instagram\.com|youtube\.com|youtu\.be)$/.test(u.hostname)||u.pathname==='/'||d.orders.some(o=>o.post===u.href))return $('#err').textContent='Use a new public post link from a supported platform.';Object.assign(d.orders[j],{post:u.href,alias:f.alias,review:f.review,views:null});save();modal.close();orders()}
function reviews(b){
 return [...d.samples,...d.orders.filter(o=>o.post&&o.views!=null&&d.camps[o.cid]?.closed)].filter(o=>b<0||M(o.i).b===b).sort((a,b)=>b.views-a.views)
}
function storeHeader(b){
 const store=d.brands[b],menu=d.menu.filter(m=>m.b===b),dish=menu[0]
 const initials=store.name.split(/\s+/).filter(x=>x!=='&').map(x=>x[0]).join('').slice(0,2)
 const eta=Math.min(...menu.map(m=>m.time))
 return `<section class="restaurant tone${b%6}">
 <div class="cover">${btn(I('left')+' All restaurants','go()','coverBack')}</div>
 <div class=identity><span class=seal aria-hidden=true>${esc(initials)}</span>
 <div class=shopName><h2>${esc(store.name)}</h2>
 <div class=shopFacts><span class=availability>${esc(store.status||'Open')}</span><span>★ ${dish.rating}</span><span>${I('pin')} ${areas[d.area]}, Lagos</span><span>${I('clock')} ${eta}–${eta+10} min</span><span>${money(fee())} delivery</span></div></div>
 ${btn('<span aria-hidden="true">▶</span> Video reviews','go(1,-1,'+b+')','pill dark')}</div></section>`
}
function profile(){
 const p=d.profile||{},posts=d.orders.filter(o=>o.post)
 main.innerHTML=`<section class=member><div class=eyebrow>FOODCENTIVE / MY PROFILE</div><h1>${esc(p.alias||'Food lover')}</h1><div class=line>${btn(I('pin')+' '+areas[d.area]+', Lagos','locationBox()','pill dark')}${btn('Edit profile','editProfile()','pill')}</div></section>
 <div class=two><article class=panel><h3>My meals</h3><p>Pick up where you left off.</p><div class=line>${btn('Favourites · '+d.saved.length,'myMeals()')}${btn('Orders · '+d.orders.length,'go(2)')}</div></article><article class=panel><h3>Delivery details</h3><p>${esc(p.addresses?.[d.area]||'No saved address for this area.')}</p>${btn('Edit delivery details','editProfile()','orange')}</article></div>
 <h2>My submissions</h2>${posts.map(o=>`<article class=panel><div class=row><h3>${esc(d.brands[o.b].name)}</h3><a href="${esc(o.post)}" target=_blank rel=noopener>View post ↗</a></div><p>${esc(o.review)}</p><b>${o.views==null?'Awaiting verification':o.views+' eligible views'}</b></article>`).join('')||'<p>No submissions yet.</p>'}<small>Demo profile · Saved in this browser only. Use sample details.</small>`
}
function myMeals(){go(0);favourites=true;list()}
function editProfile(){let p=d.profile||{}
 pop('My profile',`<form onsubmit="updateProfile(event)"><label>Screen name<input name=alias maxlength=30 value="${esc(p.alias||'')}"></label><label>Sample address in ${areas[d.area]}<input name=address maxlength=120 value="${esc(p.addresses?.[d.area]||'')}"></label><button class="pill dark wide">Save changes</button></form>`)}
function updateProfile(e){e.preventDefault();let f=Object.fromEntries(new FormData(e.target));d.profile={alias:f.alias.trim(),addresses:{...d.profile?.addresses,[d.area]:f.address.trim()}};save();modal.close();profile()}
function tick(){
 let changed=false
 for(let o of d.orders)if(o.stage<3&&o.placed){let n=Math.min(3,Math.floor((Date.now()-o.placed)/5000));if(n>o.stage){o.stage=n;changed=true}}
 if(changed){save();if(tab===2)orders()}
}
function save(){try{localStorage.setItem('foodcentive.customer.v1',JSON.stringify({profile:d.profile,cart:d.cart,orders:d.orders,area:d.area,saved:d.saved}))}catch{toast('Browser storage unavailable. Changes last for this session.')}}
d=seed()
try{Object.assign(d,JSON.parse(localStorage.getItem('foodcentive.customer.v1')||'{}'))}catch{}
let loadingId=0
function pageLoading(initial=false){
 if(typeof window==='undefined')return
 const id=++loadingId,overlay=$('#loading')
 const show=()=>{if(id!==loadingId)return;overlay.classList.remove('done');main.setAttribute('aria-busy','true')}
 const delay=initial?null:setTimeout(show,160)
 if(initial)show()
 const media=Array.from(main.querySelectorAll('img:not(.ambient)')).filter(el=>el.getBoundingClientRect().top<innerHeight&&!el.complete)
 const video=main.querySelector('video')
 if(video&&video.readyState<2&&!video.error)media.push(video)
 const wait=el=>new Promise(resolve=>{
  const end=()=>{el.removeEventListener('load',end);el.removeEventListener('loadeddata',end);el.removeEventListener('error',end);resolve()}
  for(const event of ['load','loadeddata','error'])el.addEventListener(event,end)
 })
 let timeout
 const finish=()=>{clearTimeout(delay);clearTimeout(timeout);if(id===loadingId){overlay.classList.add('done');main.removeAttribute('aria-busy')}}
 timeout=setTimeout(finish,4500)
 Promise.all([...media.map(wait),new Promise(resolve=>setTimeout(resolve,initial?650:0))]).then(finish)
}
if(typeof window!=='undefined'){
 new MutationObserver(records=>{for(const record of records)for(const node of record.addedNodes){
 if(node.nodeType!==1)continue
 for(const image of node.matches('img')?[node]:node.querySelectorAll('img')){
 if(image.complete)continue
 image.classList.add('pendingImage')
 const clear=()=>image.classList.remove('pendingImage')
 image.addEventListener('load',clear,{once:true});image.addEventListener('error',clear,{once:true})
 }
 }}).observe(document.body,{subtree:true,childList:true})
}
tick();render();pageLoading(true);setInterval(tick,1000)
