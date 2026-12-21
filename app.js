const view=document.querySelector('#view')
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
let key=''
async function request(route,data={}){
 const response=await fetch('./api/'+route,{method:'POST',headers:{'Content-Type':'application/json',...(key?{Authorization:key}:{})},body:JSON.stringify(data)})
 const result=await response.json()
 if(!response.ok)throw Error(result.error||'Unable to complete request.')
 return result
}
const field=(label,name,type='text',extra='')=>`<label>${label}<input required name="${name}" type="${type}" ${extra}></label>`
const panel=(route,content)=>`<article><form data-action="${route}">${content}<output aria-live="polite"></output></form></article>`
const campaign=c=>`<div class="tag">${esc(c.restaurant)} · ${esc(c.area)}</div><h3>${esc(c.title)}</h3><p>${esc(c.terms)}</p><small>${c.start} – ${c.end} · Lagos time</small>`
async function home(){
 key=''
 view.innerHTML=`<h1>Share your <em>food story.</em></h1>
 <p>Ask the restaurant for a purchase code after paying. Post your own video during the campaign and submit its public link before the closing date.</p>
 ${panel('verify',field('Purchase code','code','text','autocomplete="off" maxlength="16"')+'<button>Verify purchase</button><button value="status" class="secondary">Check status</button>')}
 <h2>Active campaigns across Lagos</h2>
 <input type="search" placeholder="Search by restaurant or area" aria-label="Search campaigns">
 <div id="results">Loading campaigns…</div>`
 const results=document.querySelector('#results'),search=document.querySelector('[type=search]')
 try{
  const {campaigns}=await request('discover')
  search.oninput=()=>{
   const matches=campaigns.filter(c=>[c.restaurant,c.area,c.title].join(' ').toLowerCase().includes(search.value.trim().toLowerCase()))
   results.innerHTML=matches.map(c=>'<article>'+campaign(c)+'</article>').join('')||'<p>No active campaigns found.</p>'
  }
  search.oninput()
 }catch{results.textContent='Could not load campaigns. Refresh to retry.'}
}
function login(){
 view.innerHTML=panel('login','<h2>Restaurant sign in</h2><p>Use the private key issued at registration.</p>'+field('Restaurant key','key','password')+'<button>Sign in</button>')
}
async function dashboard(){
 const d=await request('dashboard')
 if(location.hash!=='#owner')return
 view.innerHTML=`<h1>${esc(d.restaurant)}</h1><p>${esc(d.area)} · ${d.ref} · <a href="#join">Sign out</a></p>`
 if(!d.approved){view.innerHTML+='<article>Awaiting restaurant verification. Sign in again after approval.</article>';return}
 view.innerHTML+=panel('create',`<h2>Create campaign</h2><p>Dates include both days in Lagos time.</p>
 ${field('Campaign title','title','text','maxlength="80"')}${field('Reward and eligibility rules','terms','text','maxlength="500"')}
 ${field('Start','start','date')}${field('End','end','date')}<button>Publish campaign</button>`)
 view.innerHTML+='<h2>Campaigns</h2>'+d.campaigns.map(c=>panel('issue',campaign({...d,...c})+`
 <input type="hidden" name="id" value="${c.id}">
 <details><summary>Verify a paid purchase</summary><p>Check the paid receipt first. Give the code only to this diner.</p>
 ${field('Receipt number','receipt')}<button>Issue purchase code</button></details>`)).join('')
 view.innerHTML+='<h2>Video entries</h2><p>Check the creator, restaurant and original post date against the campaign dates before approving.</p>'+d.entries.map(e=>panel('review',`
 <h3>${esc(e.title)} · ${e.status}</h3><p>${e.start} – ${e.end}<br>Receipt ${esc(e.receipt)} · ${esc(e.email)}</p>
 <a target="_blank" rel="noreferrer" href="${esc(e.url)}">View original video ↗</a> · Reported date ${e.published}
 <input type="hidden" name="id" value="${e.id}">
 ${e.status==='Pending'?'<button value="Approved">Verified · Approve</button><button class="secondary" value="Rejected">Reject</button>':''}`)).join('')+'<button class="secondary" id="refresh">Refresh dashboard</button>'
 document.querySelector('#refresh').onclick=()=>dashboard().catch(login)
}
view.onsubmit=async event=>{
 event.preventDefault()
 const form=event.target,action=form.dataset.action,output=form.querySelector('output')
 const data=Object.fromEntries(new FormData(form)),choice=event.submitter?.value
 const buttons=[...form.querySelectorAll('button')]
 buttons.forEach(b=>b.disabled=true)
 output.textContent='Please wait…'
 try{
  if(action==='login'){key=data.key.trim();return await dashboard()}
  if(action==='review')data.status=choice
  const result=await request(choice==='status'?'status':action,data)
  if(choice==='status'){output.textContent='Entry status · '+result.status;return}
  if(action==='verify'){
   form.parentElement.outerHTML=panel('submit',campaign(result.campaign)+`
   <h3>Purchase verified</h3><p>Keep your code to check your status. The restaurant will review your video and contact you about rewards.</p>
   <input type="hidden" name="code" value="${esc(data.code)}">
   ${field('Your email','email','email')}${field('Public TikTok, Instagram Reel or YouTube URL','url','url')}${field('Original publication date (Lagos)','published','date')}
   <button>Submit video</button>`)
  }else if(action==='submit'){
   form.innerHTML='<h2>Video submitted</h2><p>Pending restaurant review. Use your purchase code to check status.</p><a href="./explore.html">Back to campaigns</a>'
  }else if(action==='issue'){
   output.innerHTML='Purchase code · <code>'+result.code+'</code>'
   form.reset()
  }else await dashboard()
 }catch(error){output.textContent=error.message}
 finally{buttons.forEach(b=>b.disabled=false)}
}
function render(){location.hash==='#owner'?login():home()}
window.onhashchange=render
render()
