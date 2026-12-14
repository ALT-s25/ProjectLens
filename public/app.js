const $=id=>document.getElementById(id), esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
let en=localStorage.lang==='en',tr=(a,b)=>en?b:a,P,lib,tab=0,focusIndex=0,context=[],request,viewId=0
const paths=['M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z','M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5','M9 3h6v5H9zM5 16h5v5H5zM15 16h5v5h-5zM12 8v4H7v4M12 12h5v4','M4 5h16M4 12h16M4 19h16M8 2v6M15 9v6M10 16v6','M4 5a8 3 0 1 0 16 0a8 3 0 1 0-16 0M4 5v14a8 3 0 0 0 16 0V5M4 12a8 3 0 0 0 16 0','M7 7l-5 5 5 5M17 7l5 5-5 5M14 4l-4 16','M3 5h18v14H3zM6 9h7M6 13h10','M5 3h14v18l-7-5-7 5z','M3 6h7l3 3h8v11H3z']
const icon=i=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths[i]+'"/></svg>'
const headers={'Content-Type':'application/json','X-Lens':'1'}
async function api(action,data={}){
 let r=await fetch('/api',{method:'POST',headers,body:JSON.stringify({action,...data})})
 let obj=await r.json();if(!r.ok)throw Error(obj.error);return obj
}
let timer
function toast(s){let target=$('modal').open?$('error'):$('toast');target.textContent=s;clearTimeout(timer);timer=setTimeout(()=>target.textContent='',4500)}
window.onunhandledrejection=e=>toast(e.reason.message)
function dialog(title,content){let d=$('modal');d.innerHTML='<div class="row"><h2>'+title+'</h2><button class="end" onclick="closeDialog()">✕</button></div>'+content+'<p id="error"></p>';if(!d.open)d.showModal()}
function closeDialog(){$('modal').close()}
function toggleNav(){document.body.classList.toggle('menu')}
function theme(){localStorage.theme=document.body.classList.toggle('dark')?'dark':'light';draw()}
document.body.classList.toggle('dark',localStorage.theme==='dark')
function switchLang(){en=!en;localStorage.lang=en?'en':'zh';layout();go(tab)}
function labels(){return en?['Overview','Technologies','Architecture','API routes','Data models','Source','Engineering','Notebook','Projects']:['项目导读','技术栈','模块关系','接口追踪','数据模型','源码','工程实践','项目笔记','切换项目']}
function layout(){
 document.documentElement.lang=en?'en':'zh-CN'
 $('project').innerHTML=lib.projects.map(p=>'<option value="'+p.id+'" '+(p.id===P?.id?'selected':'')+'>'+esc(p.name)+'</option>').join('')
 $('nav').innerHTML=labels().map((label,i)=>([0,5,7].includes(i)?'<small>'+({0:tr('项目分析','PROJECT'),5:tr('深入探索','EXPLORE'),7:tr('工作空间','WORKSPACE')})[i]+'</small>':'')+'<button onclick="go('+i+')" class="'+(tab===i?'active':'')+'">'+icon(i)+label+'</button>').join('')+'<small>ProjectLens　1.0</small>'
 $('search').textContent=tr('搜索项目　Ctrl K','Search　Ctrl K')
 $('lang').textContent=en?'中':'EN';$('add').textContent=tr('＋ 导入','＋ Add')
}
async function init(id){
 lib=await api('list');let stored=localStorage.last
 if(lib.projects.length)await openProject(id||(lib.projects.some(p=>p.id===stored)?stored:lib.projects[0].id));else{P=null;current=null;trail=[];go(8)}
}
async function openProject(id){let turn=++opening;let obj=await api('open',{id});if(turn!==opening)return;P=obj;reviews.clear();allNotes=false;current=null;trail=[];localStorage.last=id;focusIndex=Math.max(0,P.files.findIndex(f=>/(?:^|\/)(main|index|app)\.(ts|js|py|java)$/.test(f.p)));go(0)}
function imports(){
 dialog(tr('导入项目','Import project'),'<p>'+tr('公开 GitHub 仓库或本地目录。仅解析源码，不安装或运行仓库中的程序。','Public GitHub repository or local folder. Source is parsed, never executed.')+'</p><input id="url" placeholder="owner/repo · https://github.com/…"><input class="q" id="ref" placeholder="'+tr('分支或提交，默认 HEAD','Branch or commit, default HEAD')+'"><div class="row"><button id="fetch" class="primary" onclick="importRepo()">'+tr('分析仓库','Analyze')+'</button><button class="border" onclick="$(\'folder\').click()">'+tr('选择文件夹','Local folder')+'</button></div><p>'+tr('最多 1200 个文件，共 12 MiB，单个文件 ≤ 512 KiB。支持根目录 .projectlensignore。相同仓库与分支会更新本地索引。','Up to 1200 files, 12 MiB total, 512 KiB per file. Supports .projectlensignore. Matching repo and branch refresh the index.')+'</p>')
}
async function ingest(action,data){
 $('fetch').disabled=true;$('error').textContent=tr('正在读取并解析…','Indexing…')
 try{let obj=await api(action,data);closeDialog();await init(obj.id)}finally{if($('fetch'))$('fetch').disabled=false}
}
function importRepo(){return ingest('github',{url:$('url').value,ref:$('ref').value})}
$('folder').onchange=async e=>{
 let all=Array.from(e.target.files);e.target.value='';if(!all.length)return
 let files=all.filter(f=>f.size<=524288&&!/(^|\/)(node_modules|dist|target|build|vendor|\.git|\.venv|coverage|\.next)\/|secret|credentials|private[-_]key/i.test(f.webkitRelativePath)&&/(\.(ts|tsx|js|jsx|cjs|mjs|py|vue|java|sql|prisma|md)|^(Dockerfile|package\.json|pom\.xml|requirements\.txt|build\.gradle|pyproject\.toml|\.projectlensignore))$/i.test(f.name))
 if(files.reduce((n,f)=>n+f.size,0)>16*1024**2)throw Error(tr('请选择更小的目录','Choose a smaller folder'))
 let rows=await Promise.all(files.map(async f=>({p:f.webkitRelativePath.split('/').slice(1).join('/'),s:await f.text()})))
 await ingest('local',{name:all[0].webkitRelativePath.split('/')[0],rows})
}
function configure(){
 dialog('DeepSeek API','<p>'+tr('当前服务','Local service')+' · '+(lib.configured?tr('已配置','Configured'):tr('未配置','No key'))+'</p><input type="password" autocomplete="off" id="token" placeholder="sk-…"><p>'+tr('密钥仅保存在本地服务内存中。留空保存可清除本次密钥。也可在启动前设置 DEEPSEEK_API_KEY。','Held only in server memory. Save blank to clear. You may also set DEEPSEEK_API_KEY before startup.')+'</p><button class="primary" onclick="saveKey()">'+tr('保存','Save')+'</button>')
}
async function saveKey(){lib.configured=await api('key',{key:$('token').value});closeDialog();toast(tr('配置已更新','Updated'))}
const refs=key=>key==='routes'?P.links.routes:key==='models'?P.links.models.slice():P.files.flatMap((f,i)=>f[key].map(r=>({...r,i})))
const base=i=>P.files[i].p.split('/').pop()
const fileRef=(i,l=1,t='')=>'<button class="link" onclick="source('+i+','+l+')" title="'+esc(P.files[i].p)+'">'+esc(t||base(i)+' · L'+l)+'</button>'
const item=(a,b,on,end='→')=>'<button class="item" onclick="'+on+'"><span>'+esc(a)+'<small>'+esc(b)+'</small></span><small class="end blue">'+esc(end)+'</small></button>'
const title=(t,desc='')=>'<div class="row"><h1>'+esc(t)+'</h1><button class="end aiButton" onclick="assistant()">✧ DeepSeek</button></div><p>'+esc(desc)+'</p>'
function render(html){
 stopTour()
 viewId++;request?.abort();$('ai').innerHTML='';document.body.classList.remove('menu');layout()
 if(current&&current.id===P?.id&&current.html!==html){
  trail.push({...current,scroll:$('main').scrollTop,code:$('code')?.scrollTop||0,filter:$('main').querySelector('input[data-filter]')?.value||''})
  if(trail.length>10)trail.shift()
 }
 current={id:P?.id,html,focus:focusIndex,tab,context}
 $('main').innerHTML=pathBar()+html;$('main').scrollTop=0;if($('plane'))paintTour();if($('viewport'))bindCamera()
}
function go(i){
 tab=P?i:8;context=[];current=null;trail=[]
 if(tab===5)return source(focusIndex,1,false)
 if(tab===2)return graph(focusIndex)
 render([overview,tech,graph,apis,models,source,engineering,notebook,projects][tab]())
}
const techInfo={
 express:['HTTP 路由与中间件','HTTP routing and middleware'],axios:['HTTP 客户端','HTTP client, check test vs app usage'],bcryptjs:['密码哈希与验证','Password hashing'],jsonwebtoken:['签发或校验令牌','Token signing or validation'],'express-jwt':['请求身份校验','Request authentication'],'@prisma/client':['数据库访问客户端','Database access client'],prisma:['数据库模式与迁移工具','Schema and migrations'],postgresql:['关系型数据库','Relational database'],cors:['跨域请求策略','Cross-origin policies'],'body-parser':['请求体解析','Request parsing'],typescript:['类型检查与编译','Types and compilation'],jest:['自动化测试','Testing'],nx:['构建任务编排','Build orchestration'],slugify:['生成 URL 标识','URL slugs'],fastapi:['Python HTTP 框架','Python HTTP framework'],flask:['Python Web 框架','Python web framework'],react:['组件渲染','UI components'],vue:['响应式界面','Reactive UI'],django:['Web 应用框架','Web framework'],'spring-boot-starter-web':['Spring Web 服务','Spring web services']}
function usage(t){
 const imports=t.refs.filter(x=>!x.declared)
 const testing=r=>/(^|\/)(tests?|e2e)\/|\.(test|spec)\./i.test(P.files[r.i].p)
 if(imports.length&&imports.every(testing))return tr('仅在测试代码中发现导入','Imports found in tests only')
 let a=techInfo[t.name.toLowerCase()];return a?a[+en]:tr('查看声明与引用确认用途','Inspect usage below')}
let allNotes=false,trail=[],current=null,opening=0
function pathBar(){
 if(!P||tab===8||tab===0)return ''
 return '<div class="crumb">'+(trail.length?'<button onclick="backView()">← '+tr('返回','Back')+'</button>':'')+'<button onclick="go(0)">'+esc(P.name)+'</button> / '+labels()[tab]+'</div>'
}
function backView(){
 const old=trail.pop();if(!old)return
 current=null;tab=old.tab;focusIndex=old.focus;context=old.context
 if(old.selection){makeTour(old.selection[0]);tour.k=old.selection[1]}
 render(old.html)
 $('main').scrollTop=old.scroll
 if($('code'))$('code').scrollTop=old.code
 if(old.filter){$('main').querySelector('input[data-filter]').value=old.filter;filterList(old.filter)}
 draw()
}
function techLink(i){return '<button class="link" onclick="technology('+i+')">'+esc(P.tech[i].name)+'</button>'}
function modelLink(i){return '<button class="link" onclick="modelView('+i+')">'+esc(P.links.models[i].name)+'</button>'}
function routeLink(r){return item(r.name,r.steps.filter(s=>/\(\)$/.test(s.name)).map(s=>s.name).join(' · ')||base(r.i),'route('+P.links.routes.indexOf(r)+')',r.auth||'→')}
function fileLinks(i){
 const routes=P.links.routes.filter(r=>r.steps.some(s=>s.i===i))
 const modelIds=P.links.models.flatMap((m,j)=>m.i===i?[j]:[])
 return '<div class="row jump"><button class="border" onclick="graph('+i+')">'+labels()[2]+'</button>'+P.links.techAt[i].map(techLink).join('')+modelIds.map(modelLink).join('')+(routes.length?'<details><summary>'+tr('关联接口','Routes')+' · '+routes.length+'</summary>'+routes.map(routeLink).join('')+'</details>':'')+'</div>'
}
let tour=null,playTimer=null
function candidate(r){
 return (r.name.includes(':')?0:8)+r.models.length*5+(r.name.startsWith('POST ')?8:0)+Number(r.steps.some(s=>s.name.endsWith('.create')))*5+Math.min(6,r.steps.length)
}
function pathOf(r){
 let seen=new Set(),steps=[]
 for(const s of r.steps){
   
   if(s.name.startsWith('/')&&s.name!==r.local)continue
   if(r.steps.some(t=>t.name===s.name+'()'))continue
   if(seen.has(s.i+':'+s.l))continue
   seen.add(s.i+':'+s.l)
   steps.push(s)
 }
 let core=steps.filter(s=>s.name===r.local||/^(auth\.|prisma\.|res\.)|\(\)$/.test(s.name))
 if(core.length<3)core=steps
 if(!core.length)return [{...r,name:r.local}]
 return core.length>6?[...core.slice(0,5),core.at(-1)]:core
}
function dependencies(i){
 let result=[],seen=new Set()
 while(i!==undefined&&!seen.has(i)&&result.length<6){
   seen.add(i)
   const edges=P.edges.filter(e=>e.i===i&&!seen.has(e.j)).sort((a,b)=>P.edges.filter(e=>e.i===b.j).length-P.edges.filter(e=>e.i===a.j).length)
   result.push({i,l:edges[0]?.l||P.files[i].symbols[0]?.l||1,name:base(i),dep:true})
   i=edges[0]?.j
 }
 return result
}
function stepInfo(s,k){
 const n=s.name,src=P.files[s.i].s.split('\n').slice(s.l-1,s.l+12).join('\n')
 let a=tr('调用位置','Call site'),b=tr('查看参数来源和返回值如何传回调用方。','Inspect arguments and how the return value is used.'),symbol=5
 if(s.dep){
  const next=tour.steps[k+1]
  a=k===0?tr('起始文件','Start'):tr('依赖文件','Dependency')
  b=next?tr(base(s.i)+' 在第 '+s.l+' 行引用了 '+base(next.i)+'。点击后一个节点查看它还依赖哪些模块。',base(s.i)+' imports '+base(next.i)+' at line '+s.l+'.'):tr('此处结束当前引用路径。打开模块关系查看该文件的其他上下游。','End of the selected path. Open the graph to inspect neighbors.')
 }else if(n===tour.r.local){
  a=tr('请求入口','Request');symbol=3
  b=tr('控制器登记了 '+tour.r.local+'。','The controller registers '+tour.r.local+'. ')+(tour.r.auth==='required'?tr('此处先经过必需的身份校验，再执行处理函数。','Authentication is required before the handler runs.'):tour.r.auth==='optional'?tr('此处允许可选身份验证。','Authentication is optional.'):'')
 }else if(n.startsWith('auth.')){
  a=tr('身份校验','Identity');symbol=6
  b=tr('路由引用 '+n+'。对照这里的中间件配置，可以追踪用户信息如何传给控制器。','The route references '+n+'. Inspect how identity is passed to the handler.')
 }else if(n.endsWith('()')){
  a=tr('业务处理','Service');symbol=5
  b=tr('在项目里找到了与调用同名的函数定义。','Found a matching function definition. ')+(src.includes('422')?tr('这里会检查输入，校验失败时走 422 分支。','The input validation includes a 422 branch.'):tr('检查处理参数和返回结果，确认是否为目标实现。','Check arguments and return values to confirm the match.'))
 }else if(n.startsWith('prisma.')){
  const [,model,op]=n.split('.')
  symbol=4
  const verbs={create:['新建记录','Create'],update:['更新记录','Update'],delete:['删除记录','Delete'],count:['统计记录','Count'],findUnique:['唯一键查询','Unique lookup'],findFirst:['查找首条','First match'],findMany:['批量查询','Query']}
  a=verbs[op]?.[+en]||tr('数据访问','Database')
  b=tr('通过 Prisma 对 '+model+' 执行 '+op+'。','Prisma calls '+op+' on '+model+'. ')+(src.includes('connectOrCreate')?tr('同一份写入参数还使用 connectOrCreate，关联已有记录或创建新记录。','Nested connectOrCreate can reuse or create a related record.'):tr('打开源码可以核对具体字段与条件。','Open the code to inspect fields and conditions.'))
 }else if(n.startsWith('res.')){
  a=tr('返回响应','Response');symbol=0
  const status=n.match(/status\((\d+)\)/)?.[1]
  b=status?tr('控制器在此设置 HTTP '+status+'，并向客户端返回处理结果。','The handler sets HTTP '+status+' and responds.'):tr('处理结果在此交给响应对象。异常路径可能提前返回。','The result is passed to the response object here.')
 }
 return {a,b,symbol}
}
function makeTour(value){
 const {routes}=P.links
 const r=value.startsWith('r')?routes[+value.slice(1)]:null
 const steps=r?pathOf(r):dependencies(+value.slice(1))
 tour={value,r,steps,k:0}
}
function overview(){
 const {files,links}=P
 const rs=links.routes
 const ranked=rs.map((r,j)=>({r,j})).sort((a,b)=>candidate(b.r)-candidate(a.r))
 const filesByOut=files.map((f,i)=>({i,n:0}));for(const e of P.edges)filesByOut[e.i].n++
 filesByOut.sort((a,b)=>b.n-a.n)
 const first=ranked.length?'r'+ranked[0].j:'f'+filesByOut[0].i
 makeTour(first)
 const opts=(label,arr)=>arr.length?'<optgroup label="'+label+'">'+arr.map(([v,t])=>'<option value="'+v+'" '+(v===first?'selected':'')+'>'+esc(t)+'</option>').join('')+'</optgroup>':''
 const selection=opts(tr('请求路径','Requests'),ranked.map(({r,j})=>['r'+j,r.name]))+opts(tr('文件依赖','Dependencies'),filesByOut.map(({i})=>['f'+i,files[i].p]))
 const counts={}
 files.forEach(f=>{if(f.lang!=='Other')counts[f.lang]=(counts[f.lang]||0)+f.lines})
 const lang=Object.keys(counts).sort((a,b)=>counts[b]-counts[a])[0]||''
 const intro=[lang,files.length+tr(' 个文件',' files'),rs.length?rs.length+tr(' 条路由',' routes'):'',P.edges.length+tr(' 条内部引用',' imports')].filter(Boolean).join(' · ')
 let groups=new Map()
 rs.forEach((r,j)=>{let key=r.local.split(' ')[1]?.split('/').filter(Boolean)[0];if(key&&!key.startsWith(':')){if(!groups.has(key))groups.set(key,[]);groups.get(key).push(j)}})
 const readme=files.findIndex(f=>/^readme.md$/i.test(f.p))
 const introFile=readme<0?'':fileRef(readme,1,'README ↗')
 const modules=[...groups].sort((a,b)=>b[1].length-a[1].length).map(([key,idx])=>'<button class="link" onclick="routeGroup('+idx[0]+')">/'+esc(key)+' · '+idx.length+'</button>').join('')
 return '<div class="explore"><div class="row mast"><div><h1>'+esc(P.name)+'</h1><small>'+intro+'</small></div><div class="end">'+introFile+'<button class="border" onclick="graph(tour.steps[tour.k].i)">'+tr('模块地图','Module map')+'</button><button class="primary" onclick="askTour(-1)">✧ '+tr('生成架构解读','AI architecture review')+'</button></div></div><div class="atlas"><div class="row controls"><select aria-label="Explore" id="pathChoice" onchange="changeTour(this.value)">'+selection+'</select><button id="play" class="end" onclick="playTour()">'+playLabel()+'</button></div><div class="storymap"><div id="plane"></div><div id="lens"></div></div></div><div id="reading"></div><section class="further"><h2>'+tr('继续探索','Explore further')+'</h2><div>'+modules+'</div><div>'+P.tech.slice(0,10).map((t,j)=>techLink(j)).join('')+'</div><button class="blue" onclick="go(1)">'+tr('全部技术与依赖','All technologies')+' →</button></section></div>'
}
function playLabel(){
 return playTimer?'Ⅱ '+tr('暂停','Pause'):'▷ '+tr('播放推演','Play trace')
}
function changeTour(v){
 stopTour();makeTour(v);paintTour()
}
function stopTour(){
 clearInterval(playTimer);playTimer=null
 if($('play')){$('play').textContent=playLabel();drawTracks()}
}
function playTour(){
 if(playTimer)return stopTour()
 if($('ai').innerHTML)assistant();if(tour.k===tour.steps.length-1)selectStep(0)
 playTimer=setInterval(()=>{
   if(!$('plane'))return stopTour()
   selectStep(tour.k+1)
   if(tour.k>=tour.steps.length-1)stopTour()
 },2100)
 $('play').textContent=playLabel();drawTracks()
}
function paintTour(){
 if(!$('plane'))return
 const {r,steps,k}=tour
 $('pathChoice').value=tour.value
 $('play').disabled=steps.length<2
 const nodes=steps.map((s,i)=>{
 const {a,symbol}=stepInfo(s,i)
 return '<button class="station" onclick="stopTour();selectStep('+i+')" title="'+esc(s.name)+'"><span>'+icon(symbol)+esc(a)+'</span><small>'+esc(s.name)+'</small></button>'
 }).join('')
 $('plane').innerHTML='<div class="mapnote">'+(r?tr('请求推演 · 静态分析','Request · Static analysis'):tr('依赖路径 · 静态分析','Imports · Static analysis'))+'</div><div id="stations" data-size="'+steps.length+'"><svg id="tracks"></svg>'+nodes+'</div>'
 selectStep(k)
 $('reading').innerHTML=reading()
}
function selectStep(k){
 const {steps,r}=tour
 if(!steps[k])return
 tour.k=k
 const s=steps[k],info=stepInfo(s,k);focusIndex=s.i
 context=[s,...steps.filter((_,j)=>j!==k)]
 if(current?.tab===0){current.focus=focusIndex;current.context=context;current.selection=[tour.value,k]}
 if($('ai').innerHTML)assistant()
 document.querySelectorAll('.station').forEach((el,i)=>{el.classList.toggle('selected',i===k);el.classList.toggle('visited',i<k);el.setAttribute('aria-pressed',i===k)})
 const code=P.files[s.i].s.split('\n').slice(s.l-1,s.l+2).map(v=>v.trimEnd()).join('\n')
 $('lens').innerHTML='<div class="row"><small>'+tr('步骤','Step')+' '+(k+1)+' / '+steps.length+'</small><button class="end" onclick="stopTour();selectStep('+(k-1)+')" '+(!k?'disabled':'')+'>←</button><button onclick="stopTour();selectStep('+(k+1)+')" '+(k===steps.length-1?'disabled':'')+'>→</button></div><h2>'+esc(info.a)+'</h2><p>'+esc(info.b)+'</p><pre>'+esc(code)+'</pre><div class="row">'+fileRef(s.i,s.l)+'<button class="blue" onclick="graph('+s.i+')">'+tr('依赖图','Graph')+' ↗</button></div><button class="aiButton full" onclick="askTour(-2)">✧ '+tr('解释这一步','Explain this step')+'</button>'
 requestAnimationFrame(drawTracks)
}
function drawTracks(){
 const svg=$('tracks');if(!svg)return
 const nodes=[...document.querySelectorAll('.station')]
 svg.innerHTML=nodes.slice(1).map((b,i)=>{
 const a=nodes[i],horizontal=a.offsetTop===b.offsetTop
 let x=a.offsetLeft+a.offsetWidth/2,y=a.offsetTop+a.offsetHeight/2,u=b.offsetLeft+b.offsetWidth/2,v=b.offsetTop+b.offsetHeight/2
 let dx=horizontal?Math.sign(u-x):0,dy=horizontal?0:Math.sign(v-y)
 x+=dx*a.offsetWidth/2;y+=dy*a.offsetHeight/2;u-=dx*b.offsetWidth/2;v-=dy*b.offsetHeight/2
 let d='M'+x+' '+y+'L'+u+' '+v
 let angle=Math.atan2(v-y,u-x)*180/Math.PI
 return '<g class="'+(i<tour.k?'lit':'')+'"><path d="'+d+'"/><path transform="translate('+u+' '+v+') rotate('+angle+')" d="M-8 -4L-2 0 -8 4"/>'+(i===tour.k&&playTimer?'<circle r="3"><animateMotion dur="1.1s" repeatCount="indefinite" path="'+d+'"/></circle>':'')+'</g>'
 }).join('')
}
function insights(){
 const {steps,r}=tour,items=[]
 function add(title,text,refs){items.push({title,text,refs})}
 const data=steps.filter(s=>s.name.startsWith('prisma.'))
 const write=data.find(s=>s.name.endsWith('.create'))
 const read=data.find(s=>s.name.endsWith('.findUnique'))
 const piece=s=>P.files[s.i].s.split('\n').slice(s.l-1,s.l+31).join('\n')
 if(read&&write&&read.name.split('.')[1]===write.name.split('.')[1]&&read.l<write.l){
 const field=piece(read).match(/where:\s*\{\s*(\w+)/)?.[1]
 const code=piece(read).match(/HttpException\((\d+)/)?.[1]
 add(tr('写入前，为什么先查一次？','Why read before writing?'),tr('服务先调用 '+read.name+(field?'，查询条件包含 '+field:'')+'，随后才调用 '+write.name+'。'+(code?'两处之间还能看到 HTTP '+code+' 的异常分支。':'')+'要判断并发写入时能否避免重复，还要检查数据库的唯一约束。','The service calls '+read.name+' before '+write.name+'. Check unique constraints before assuming this also prevents concurrent duplicates.'),[read,write])
 }
 if(write&&piece(write).includes('connectOrCreate')){
 const key=piece(write).match(/(\w+):\s*\{\s*connectOrCreate/)?.[1]
 add(tr('关联记录已经存在时怎么办？','What if a related record already exists?'),tr('创建记录时，'+(key?key+' 字段':'嵌套参数')+'使用 connectOrCreate。Prisma 会按条件连接已有记录，找不到时再创建。对照 where 和 create 的字段，就能看出项目如何识别同一条记录。','The create operation uses connectOrCreate. Compare the where and create fields to see how existing records are identified and reused.'),[write])
 }
 if(r?.auth){
 const peer=P.links.routes.find(x=>x.i===r.i&&x.auth&&x.auth!==r.auth)
 if(peer)add(tr('同一个控制器，为什么身份要求不同？','Why do the authentication rules differ?'),tr(r.name+' 使用 auth.'+r.auth+'，而 '+peer.name+' 使用 auth.'+peer.auth+'。要求写在路由注册处。比较两处如何读取用户信息，可以看出匿名请求在哪一步会被区别处理。',r.name+' uses auth.'+r.auth+' while '+peer.name+' uses auth.'+peer.auth+'. Compare how each handler reads the user identity.'),[r,peer])
 }
 if(data.length&&!items.length)add(tr('请求读写了哪些数据？','Which data does the request touch?'),tr('沿这条路径可以找到 '+data.map(x=>x.name).join('、')+'。检查查询条件与返回字段，能判断哪些数据真正进入响应。','Inspect query conditions and selected fields for '+data.map(x=>x.name).join(', ')+'.'),data.slice(0,3))
 const active=steps.find(s=>s.name.endsWith('()'))||steps[0]
 const upstream=P.edges.filter(e=>e.j===active.i)
 if(upstream.length)add(tr('修改 '+base(active.i)+' 会影响哪里？','What depends on '+base(active.i)+'?'),tr('索引中有 '+upstream.length+' 条内部引用指向这个文件。可以先读 '+base(upstream[0].i)+' 的导入语句，再核对实际使用的符号。引用关系本身不能证明每个调用方都会受影响。','There are '+upstream.length+' incoming import sites. Check which symbols are actually consumed before judging the impact.'),upstream.slice(0,3))
 if(items.length<2){
 const f=P.files[active.i]
 add(tr('从哪个符号开始阅读？','Where should you start reading?'),tr(base(active.i)+' 中识别到 '+f.symbols.length+' 处定义。'+(f.symbols.length?'可以从 '+f.symbols.slice(0,3).map(v=>v.name).join('、')+' 入手，对照其输入和返回值。':'先检查本文件的声明与外部依赖。'),base(active.i)+' has '+f.symbols.length+' indexed definitions. Compare their inputs and return values.'),[active,...f.symbols.slice(0,1).map(v=>({i:active.i,l:v.l}))])
 }
 return items.slice(0,3)
}
function reading(){
 const {r,steps}=tour
 const ideas=insights()
 const t=r?r.tech:P.links.techAt[steps[0].i]
 return '<div class="editorial">'+reviewArticle()+'<div class="row"><h2>'+tr('值得追问的设计','Design questions')+'</h2><small class="end">'+tr('本地源码分析','Local analysis')+'</small></div>'+ideas.map((a,j)=>'<article><h3>'+esc(a.title)+'</h3><p>'+esc(a.text)+'</p>'+a.refs.map(x=>fileRef(x.i,x.l)).join('')+'<button class="blue" onclick="askTour('+j+')">✧ '+tr('深入追问','Ask DeepSeek')+'</button></article>').join('')+'</div><div class="sideRead"><h3>'+tr('这条路径涉及什么？','On this path')+'</h3>'+t.slice(0,8).map(i=>item(P.tech[i].name,usage(P.tech[i]),'technology('+i+')')).join('')+(r?r.models.map(modelLink).join(''):'')+'<button class="border section full" onclick="'+(r?'route('+P.links.routes.indexOf(r)+')':'graph('+steps[0].i+')')+'">'+tr('展开完整分析','Explore details')+' →</button></div>'
}
function askTour(j){
 stopTour()
 if($('ai').innerHTML)assistant()
 const idea=insights()[j],s=tour.steps[tour.k]
 context=idea?[...idea.refs,...tour.steps]:j===-2?[s,...tour.steps]:tour.steps
 assistant()
 const path=tour.r?.name||base(tour.steps[0].i)
 $('question').value=path+' · '+(idea?idea.title:j===-2?tr('解释 '+s.name+' 的输入、输出和异常分支。','Explain inputs, outputs and failures for '+s.name):tr('写一篇简短的架构拆解。先给出该路径的核心设计，再选出最值得借鉴的两处实现，分析取舍、失败条件和可以验证的改进。','Review the design, two reusable ideas, tradeoffs and failure cases.'))+tr(' 引用给出的文件和行号，区分源码事实与推断。',' Cite supplied lines and distinguish facts from inference.')
 preview()
}

function stepsHtml(r,compact=false){
 let steps=r.steps.filter((s,j,a)=>!a.slice(0,j).some(v=>v.i===s.i&&v.l===s.l))
 if(compact)steps=steps.filter(s=>s.name===r.local||s.name.startsWith('auth.')||s.name.endsWith('()')||s.name.startsWith('prisma.')||s.name.startsWith('res.')).slice(0,6)
 return '<div class="steps">'+steps.map(s=>'<button onclick="source('+s.i+','+s.l+')"><b>'+esc(s.name)+'</b><small>'+esc(base(s.i))+' · L'+s.l+'</small></button>').join('')+'</div>'
}
function technology(j){
 tab=1
 const t=P.tech[j],uses=t.uses||[],locations=t.refs.filter(r=>!r.declared),routes=P.links.routes.filter(r=>r.tech.includes(j))
 context=[...uses,...t.refs]
 const test=locations.filter(r=>/(^|\/)(tests?|e2e)\/|\.(test|spec)\./i.test(P.files[r.i].p))
 const desc=locations.length?tr('共 '+locations.length+' 处导入，其中 '+test.length+' 处位于测试代码。','Imports: '+locations.length+' · test imports: '+test.length):tr('仅在清单或配置中识别，未匹配到直接导入。','Declared or configured. No direct imports detected.')
 render(title(t.name+' '+t.version,usage(t))+'<p>'+desc+'</p><div class="spread"><div><h2 class="section">'+tr('调用位置','Usage')+'</h2>'+(uses.map(u=>item(u.name+'()',P.files[u.i].p,'source('+u.i+','+u.l+')','L'+u.l)).join('')||empty())+'<h2 class="section">'+tr('声明与导入','Declarations and imports')+'</h2>'+t.refs.map(r=>item(P.files[r.i].p,P.files[r.i].s.split('\n')[r.l-1]?.trim().slice(0,125),'source('+r.i+','+r.l+')','L'+r.l)).join('')+'</div><div class="story"><h2>'+tr('关联接口','Related routes')+'</h2><p>'+tr('按处理函数所在文件的依赖匹配，单次请求可能不经过该技术。','File-level matches, not proof of execution.')+'</p>'+(routes.map(routeLink).join('')||empty())+'</div></div>')
}
function routeGroup(j){
 const r=P.links.routes[j],group=r.local.split(' ')[1].split('/').filter(Boolean)[0]
 const rows=P.links.routes.filter(v=>v.local.split(' ')[1]?.split('/').filter(Boolean)[0]===group)
 tab=3;context=rows.slice(0,6)
 render(title('/'+group,tr('按局部路由的第一段分组。','Grouped by the first local path segment.'))+rows.map(routeLink).join(''))
}
function apis(){
 context=P.links.routes.slice(0,6)
 return title(labels()[3],tr('能识别唯一挂载点时显示推导路径。其余路径按源码原样列出。','Paths include unambiguous inferred mounts where available.'))+filterBox()+'<div id="entries">'+(P.links.routes.map(routeLink).join('')||empty())+'</div>'
}
function route(j){
 tab=3
 let r=P.links.routes[j]
 focusIndex=r.i;context=[r,...r.steps.filter(s=>s.name.endsWith('()')||s.name.startsWith('prisma.')),...r.steps]
 render(title(r.name,tr('根据挂载位置、路由和同名函数推导。条件分支与运行时调用顺序需要另行验证。','Inferred from mount sites and matching names, not a runtime trace.'))+'<div class="spread"><div><h2 class="section">'+tr('请求处理路径','Request path')+'</h2>'+stepsHtml(r)+'</div><div class="story"><h2>'+tr('入口代码','Entry point')+'</h2>'+fileRef(r.i,r.l)+snippet(r.i,r.l,7)+'<button class="border" onclick="graph('+r.i+')">'+tr('查看模块关系','Module graph')+' →</button><h3 class="section">'+tr('关联文件中的技术','Related imports')+'</h3>'+r.tech.map(techLink).join('')+(r.models.length?'<h3 class="section">'+labels()[4]+'</h3>'+r.models.map(modelLink).join(''):'')+'</div></div>')
}
function modelView(j){
 tab=4;let m=P.links.models[j],f=P.files[m.i],routes=P.links.routes.filter(r=>r.models.includes(j))
 context=[m,...routes]
 let next=f.models.find(x=>x.l>m.l)
 render(title(m.name,f.p)+fileRef(m.i,m.l)+snippet(m.i,m.l,Math.min(50,next?next.l-m.l:50))+'<h2 class="section">'+tr('使用此模型的候选接口','Related routes')+'</h2>'+(routes.map(routeLink).join('')||empty()))
}
const empty=()=>'<p>'+tr('未匹配到相关信息，可在源码中继续查找。','No matches. Inspect source for details.')+'</p>'
function filterBox(){return '<input data-filter placeholder="'+tr('筛选当前列表…','Filter…')+'" oninput="filterList(this.value)">'}
function filterList(q){for(let e of document.querySelectorAll('#entries>.item'))e.style.display=e.textContent.toLowerCase().includes(q.toLowerCase())?'':'none'}
function tech(){return title(labels()[1],tr('涵盖依赖声明、外部引用与未解析的模块名。点击查看实际位置。','Declarations, external imports and unresolved names. Select to inspect.'))+filterBox()+'<div id="entries">'+(P.tech.map((t,i)=>item(t.name+'  '+t.version,usage(t),'technology('+i+')',t.refs.length+' '+tr('处','refs'))).join('')||empty())+'</div>'}
function relationships(){
 let all=refs('models').filter(m=>P.files[m.i].p.endsWith('.prisma')),result=[]
 for(const m of all){
 let file=P.files[m.i],lines=file.s.split('\n')
 for(let j=m.l;j<lines.length&&!/^\s*}/.test(lines[j]);j++){
 let parts=lines[j].trim().match(/^(\w+)\s+(\w+)(\[\]|\?)?/)
 if(!parts||!all.some(t=>t.name===parts[2]&&t.i===m.i))continue
 result.push('<div class="row rail"><b>'+esc(m.name)+'</b> → '+esc(parts[2])+'<small>'+esc(parts[3]==='[]'?tr('多个','many'):parts[3]==='?'?tr('可选','optional'):tr('单个','one'))+'</small>'+fileRef(m.i,j+1,parts[1])+'</div>')
 }}
 return result.length?'<details class="card" open><summary>'+tr('Prisma 关联字段','Prisma relations')+'</summary>'+result.join('')+'</details>':''
}
function models(){let rows=refs('models');context=rows.filter(r=>P.files[r.i].p.endsWith('.prisma'));if(!context.length)context=rows
 return title(labels()[4],tr('按定义位置列出模型和建表语句，历史迁移可能重复。','Models and table definitions include historical migrations.'))+relationships()+filterBox()+'<div id="entries">'+(rows.sort((a,b)=>Number(P.files[a.i].p.endsWith('.sql'))-Number(P.files[b.i].p.endsWith('.sql'))).map(r=>item(r.name,P.files[r.i].p,'modelView('+P.links.models.indexOf(r)+')','L'+r.l)).join('')||empty())+'</div>'}
function snippet(i,l,n=10){return '<pre class="source">'+P.files[i].s.split('\n').slice(l-1,l-1+n).map((v,j)=>'<span class="line"><i>'+(j+l)+'</i>'+esc(v)+'</span>').join('')+'</pre>'}
function picker(i,fn){return '<select class="full" onchange="'+fn+'(+this.value)">'+P.files.map((f,k)=>'<option value="'+k+'" '+(i===k?'selected':'')+'>'+esc(f.p)+'</option>').join('')+'</select>'}
function source(i,l=1,push=true){
 
 focusIndex=i;tab=5;let f=P.files[i];context=[{i,l}]
 let lines=f.s.split('\n'),lo=Math.max(0,l-161),hi=Math.min(lines.length,l+200)
 render(title(base(i),f.p+' · '+f.lines+' '+tr('行','lines'))+picker(i,'source')+fileLinks(i)+'<div class="row section"><button class="border" onclick="noteDialog()">'+tr('记笔记','Note')+'</button><input style="width:112px" type="number" aria-label="Line" min="1" max="'+f.lines+'" value="'+l+'" onchange="if(this.checkValidity())source('+i+',+this.value||1)"><small>'+tr('定位行','Jump to line')+'</small></div><div>'+f.symbols.slice(0,60).map(s=>fileRef(i,s.l,s.name)).join('')+'</div>'+(lo?fileRef(i,lo,tr('前一段','Earlier')):'')+'<pre class="source" id="code">'+lines.slice(lo,hi).map((v,j)=>'<span class="line '+(lo+j+1===l?'hit':'')+'" ondblclick="source('+i+','+(lo+j+1)+')"><i>'+(lo+j+1)+'</i>'+esc(v)+'</span>').join('')+'</pre>'+(hi<lines.length?fileRef(i,hi+1,tr('后一段','Later')):'')+'<h3>'+tr('同名调用候选','Call candidates')+'</h3>'+f.calls.filter(c=>c.target).slice(0,60).map(c=>fileRef(c.target.i,c.target.l,c.name+' · L'+c.l+' → '+base(c.target.i))).join(''))
 $('code').scrollTop=Math.max(0,(l-lo-1)*24.7-120)
}
function graph(i){
 tab=2;focusIndex=i
 let up=[...new Set(P.edges.filter(e=>e.j===i).map(e=>e.i))],down=[...new Set(P.edges.filter(e=>e.i===i).map(e=>e.j))]
 context=[i,...up,...down].map(i=>({i,l:1}))
 let col=(a,c)=>'<div>'+a.map(j=>'<button class="node '+c+'" title="'+esc(P.files[j].p)+'" onclick="'+(j===i?'source':'graph')+'('+j+')">'+esc(base(j))+'<small>'+esc(P.files[j].lang)+'</small></button>').join('')+'</div>'
 render(title(labels()[2],tr('围绕一个文件探索直接依赖，点击两侧节点切换中心。','Direct imports around one file. Select a neighbor to refocus.'))+picker(i,'graph')+'<div class="legend sub"><span>'+tr('引用它','Imported by')+' · '+up.length+'</span><span>'+tr('当前文件','Focus')+'</span><span>'+tr('它引用','Imports')+' · '+down.length+'</span></div><div class="viewport" id="viewport"><div class="graph" id="graph"><svg></svg>'+col(up,'up')+col([i],'current')+col(down,'down')+'</div></div><div class="row zoom"><button onclick="magnify(.8)">−</button><small id="factor">100%</small><button onclick="magnify(1.25)">＋</button><button onclick="magnify(0)">'+tr('复位','Reset')+'</button></div><h2 class="section">'+tr('依赖依据','Import sites')+'</h2>'+ (P.edges.filter(e=>e.i===i||e.j===i).map(e=>item(base(e.i)+' → '+base(e.j),P.files[e.i].p,'source('+e.i+','+e.l+')','L'+e.l)).join('')||empty()))
 requestAnimationFrame(draw)
}
function draw(){
 requestAnimationFrame(drawTracks)
 let g=$('graph');if(!g)return
 let svg=g.querySelector('svg'),c=g.querySelector('.current')
 svg.setAttribute('width',g.clientWidth);svg.setAttribute('height',g.scrollHeight)
 svg.innerHTML=[...g.querySelectorAll('.up,.down')].map(n=>{
 let [a,b]=n.classList.contains('up')?[n,c]:[c,n]
 let x=a.offsetLeft+a.offsetWidth,y=a.offsetTop+a.offsetHeight/2,u=b.offsetLeft,v=b.offsetTop+b.offsetHeight/2,m=(x+u)/2
 return '<path d="M'+x+' '+y+'C'+m+' '+y+' '+m+' '+v+' '+u+' '+v+'m-5 -4 5 4-5 4" fill="none" stroke="var(--blue)"/>'
 }).join('')
}
window.onresize=draw;new ResizeObserver(drawTracks).observe($('main'))
function designs(){
 let rules=[
 [/controller[.]/i,'Controller',tr('请求入口与业务处理如何分工？','How does HTTP handling delegate business logic?')],
 [/mapper[.]/i,'Mapper',tr('内部数据怎样转换成响应结构？','How is the response mapped?')],
 [/middleware|auth[.]ts/i,'Middleware',tr('哪些请求共享中间件？','Which requests share middleware?')],
 [/factory|strategy/i,'Factory / Strategy',tr('实例创建与行为选择是否被封装？','How are creation and behavior delegated?')],
 [/mock[.]/i,'Test doubles',tr('如何隔离外部依赖？','How are external dependencies isolated?')]]
 let items=rules.map(([re,name,question])=>{
 let files=P.files.map((f,i)=>({i,p:f.p})).filter(f=>re.test(f.p)).slice(0,4)
 if(!files.length)return ''
 let i=files[0].i,l=P.files[i].symbols[0]?.l||1
 return '<div class="rail"><b>'+name+'</b><p>'+question+'</p>'+files.map(o=>fileRef(o.i,P.files[o.i].symbols[0]?.l||1)).join('')+'<button class="aiButton" onclick="explainDesign('+i+','+l+',this)">✧ '+tr('分析取舍','Analyze')+'</button></div>'
 }).join('')
 return items?'<div class="card"><h2>'+tr('设计与复用线索','Design and reuse')+'</h2><p>'+tr('按文件命名定位候选实现。请结合代码验证设计目的。','Filename hints only. Verify intent in source.')+'</p>'+items+'</div>':''
}
function explainDesign(i,l,b){
 if($('ai').innerHTML)assistant()
 context=[{i,l},...P.edges.filter(e=>e.j===i).map(e=>({i:e.i,l:e.l})),...P.edges.filter(e=>e.i===i).map(e=>({i:e.j,l:1}))]
 assistant()
 $('question').value=b.parentElement.querySelector('p').textContent+tr(' 引用源码，解释设计取舍、局限与可复用条件。',' Cite source, tradeoffs and conditions for reuse.')
 preview()
}
function engineering(){
 let flags=refs('checks'),files=P.files.map((f,i)=>({i,...f})).filter(f=>/package.json|pom.xml|Dockerfile|requirements.txt|build.gradle|pyproject.toml|[.\/]test|spec\.|README/i.test(f.p))
 context=files.map(f=>({i:f.i,l:1}))
 return title(labels()[6],tr('构建、测试与代码中值得核对的位置。静态线索不代表已确认的缺陷。','Build, tests and static review clues. Findings are not confirmed defects.'))+designs()+'<div class="grid"><div class="card"><h2>'+tr('配置与测试','Configuration and tests')+'</h2>'+files.map(f=>item(base(f.i),f.p,'source('+f.i+')')).join('')+'</div><div class="card"><h2>'+tr('审阅线索','Review')+'</h2>'+(flags.map(f=>item(f.name,base(f.i),'source('+f.i+','+f.l+')','L'+f.l)).join('')||empty())+'<h3 class="section">'+tr('被引用最多的文件','Most imported')+'</h3>'+P.files.map((f,i)=>[i,P.edges.filter(e=>e.j===i).length]).sort((a,b)=>b[1]-a[1]).filter(x=>x[1]).slice(0,6).map(([i,n])=>item(base(i),P.files[i].p,'graph('+i+')',n)).join('')+'</div></div>'
}
function projects(){
 return '<div class="row"><h1>'+labels()[8]+'</h1><button class="end primary" onclick="imports()">'+tr('导入','Import')+'</button></div>'+lib.projects.map((p,k)=>'<div class="card"><h2>'+esc(p.name)+'</h2><p>'+new Date(p.updated).toLocaleString()+'</p><div class="row"><button class="border" onclick="openProject(\''+p.id+'\')">'+tr('打开','Open')+'</button>'+(P?.id===p.id?'<button class="border" onclick="downloadReport()">'+tr('导出 Markdown','Export Markdown')+'</button>':'')+'<button class="end" onclick="removeProject('+k+')">'+tr('移除','Remove')+'</button></div></div>').join('')
}
async function removeProject(k){if(!confirm(tr('移除该项目和它的笔记，并清空共享分析缓存？','Remove project, its notes and clear shared analysis cache?')))return;await api('remove',{id:lib.projects[k].id});await init()}
function noteDialog(text=''){
 dialog(tr('保存笔记','Save note'),'<p>'+esc(P.name)+'</p><textarea id="memo"></textarea><button class="primary" onclick="saveNote()">'+tr('保存','Save')+'</button>');$('memo').value=text
}
async function saveNote(){
 let text=$('memo').value.trim();if(!text)return
 let f=context[0]
 let n=await api('note',{note:{text,project:P.id,name:P.name,path:f&&P.files[f.i].p,line:f?.l,time:Date.now()}})
 lib.notes.unshift(n);closeDialog();toast(tr('已收藏','Saved'));if(tab===7)go(7)
}
async function delNote(i){if(!confirm(tr('删除笔记？','Delete note?')))return;await api('forget',{id:lib.notes[i].id});lib.notes.splice(i,1);go(7)}
async function locate(i){let n=lib.notes[i];await openProject(n.project);let j=P.files.findIndex(f=>f.p===n.path);if(j>=0)source(j,Math.min(n.line,P.files[j].lines))}
function notebook(){return title(labels()[7],allNotes?tr('正在查看全部项目的笔记，预览将包含跨项目内容。','All projects, including in AI previews.'):tr('当前项目的笔记和解读。更新仓库后行号可能变化。','Notes for this project. Lines may change on refresh.'))+'<div class="row"><button class="border" onclick="allNotes=!allNotes;go(7)">'+(allNotes?tr('仅当前项目','Current project'):tr('跨项目查看','All projects'))+'</button><button class="border" onclick="noteDialog()">'+tr('新建笔记','New note')+'</button><button class="border" onclick="downloadReport()">'+tr('导出当前项目','Export current project')+'</button></div>'+(lib.notes.filter(n=>allNotes||n.project===P.id).map(n=>{const i=lib.notes.indexOf(n);return '<div class="card"><div class="row"><b>'+esc(n.name)+'</b><button class="end" onclick="delNote('+i+')">✕</button></div><button class="link" onclick="locate('+i+')">'+esc(n.path||n.name)+'</button><div class="answer">'+esc(n.text)+'</div></div>'}).join('')||empty())}
function downloadReport(){
 let md=['# '+P.name,P.src,'## '+labels()[1],...P.tech.map(t=>'- '+t.name+' '+t.version+' · '+usage(t)),'## '+labels()[3],...refs('routes').map(r=>'- '+r.name+' · '+P.files[r.i].p+':'+r.l),'## '+labels()[4],...refs('models').map(r=>'- '+r.name+' · '+P.files[r.i].p+':'+r.l),'## '+labels()[7],...lib.notes.filter(n=>n.project===P.id).map(n=>n.text+'\n')].join('\n')
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([md],{type:'text/markdown'}));a.download='ProjectLens.md';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
function find(){if(!P)return;dialog(tr('搜索项目','Search'),'<input id="term" placeholder="JWT / main.ts / createArticle" oninput="lookup(this.value)"><div id="found"></div>');$('term').focus()}
function lookup(q){
 q=q.trim().toLowerCase();if(!q){$('found').innerHTML='';return}
 let list=[]
 P.tech.forEach((t,i)=>{if(t.name.toLowerCase().includes(q))list.push(item(t.name,usage(t),'closeDialog();technology('+i+')'))})
 refs('routes').forEach((r,j)=>{if((r.name+' '+(r.auth?'jwt':'')).toLowerCase().includes(q))list.push(item(r.name,base(r.i),'closeDialog();route('+j+')'))})
 P.files.forEach((f,i)=>{if(list.length>=80)return
 let at=f.s.toLowerCase().indexOf(q)
 if(at>=0||f.p.toLowerCase().includes(q)){
 let l=at<0?1:f.s.slice(0,at).split('\n').length
 list.push(item(f.p,f.s.split('\n')[l-1].trim().slice(0,90),'closeDialog();source('+i+','+l+')','L'+l))
 }})
 $('found').innerHTML=list.join('')||empty()
}
window.onkeydown=e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();find()}}
const reviews=new Map()
function reviewKey(){return JSON.stringify([P.id,P.name,tour.value,tour.steps.map(v=>P.files[v.i].s.slice(0,100))])}
function reviewArticle(){
 const a=reviews.get(reviewKey())
 if(!a)return ''
 const body=a.text.split('\n').map(line=>{
 const txt=esc(line.replace(/^#{1,5}\s+/,'')).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/`([^`]+)`/g,'<code>$1</code>')
 return /^#+\s/.test(line)?'<h3>'+txt+'</h3>':line.trim()?'<p>'+txt+'</p>':''
 }).join('')
 return '<article class="longread"><div class="row"><b>DeepSeek · '+tr('模型解读','AI review')+'</b><button class="end border" onclick="noteDialog(reviews.get(reviewKey()).text)">'+tr('保存到笔记','Save note')+'</button></div>'+body+'<h3>'+tr('路径源码 · 请对照核实','Path sources · verify claims')+'</h3>'+tour.steps.map(s=>fileRef(s.i,s.l)).join('')+'</article>'
}
function expandReview(){
 if(!$('reading')||!$('answer')?.dataset.complete)return
 reviews.set(reviewKey(),{text:$('answer').textContent})
 $('reading').innerHTML=reading()
 assistant()
 $('reading').scrollIntoView({block:'start'})
}
let camera={x:0,y:0,scale:1}
function applyCamera(){
 const g=$('graph')
 if(!g)return
 g.style.transform='translate('+camera.x+'px,'+camera.y+'px) scale('+camera.scale+')'
 $('factor').textContent=Math.round(camera.scale*100)+'%'
}
function magnify(k,x,y){
 const frame=$('viewport')
 if(!frame)return
 x??=frame.clientWidth/2;y??=frame.clientHeight/2
 if(!k)camera={x:0,y:0,scale:1}
 else{
 const next=Math.min(2.4,Math.max(.25,camera.scale*k))
 camera.x=x-(x-camera.x)*next/camera.scale
 camera.y=y-(y-camera.y)*next/camera.scale
 camera.scale=next
 }
 applyCamera()
}
function bindCamera(){
 const frame=$('viewport')
 if(!frame)return
 magnify(0)
 let origin
 frame.onpointerdown=e=>{
 if(e.target.closest('button'))return
 frame.setPointerCapture(e.pointerId)
 origin=[e.clientX-camera.x,e.clientY-camera.y]
 }
 frame.onpointermove=e=>{
 if(!origin)return
 camera.x=e.clientX-origin[0];camera.y=e.clientY-origin[1];applyCamera()
 }
 frame.onlostpointercapture=()=>origin=null
 frame.onwheel=e=>{
 e.preventDefault()
 const b=frame.getBoundingClientRect()
 magnify(e.deltaY<0?1.12:1/1.12,e.clientX-b.left,e.clientY-b.top)
 }
}

function assistant(){
 stopTour()
 if($('ai').innerHTML){request?.abort();$('ai').innerHTML='';draw();return}
 $('ai').innerHTML='<div class="row"><h2>✧ DeepSeek</h2><button class="end" onclick="assistant()">✕</button></div><p>'+esc(P.name)+' · '+esc($('main').querySelector('h1')?.textContent||labels()[tab])+'</p><select id="model" class="full"><option>deepseek-flash</option><option>deepseek-v4-pro</option></select><div id="answer" class="answer"></div><div id="saveAI"></div><textarea class="q" id="question"></textarea><textarea id="preview" style="display:none;height:220px" oninput="sizeHint()"></textarea><p id="hint">'+tr('先生成可编辑的请求预览。只有点击发送后才会将内容交给 DeepSeek。','Preview first. Only Send transmits the preview to DeepSeek.')+'</p><div class="row"><button class="border" onclick="preview()">'+tr('预览上下文','Preview')+'</button><button id="send" disabled class="primary" onclick="send()">'+tr('发送','Send')+'</button><button onclick="configure()">⚙</button></div>'
 $('question').value=(en?['Explain the architecture and entry points.','Explain the role of this technology.','Explain this module and its dependencies.','Trace this request and its failure paths.','Explain these relationships.','Explain the highlighted code and its design.','Review build and test practices.','Compare the designs in my saved notes.']:['分析架构、启动入口和技术分工，指出一项值得借鉴的设计。','解释当前技术在项目中的用途、替代方案与取舍。','解释中心模块与上下游职责，指出可能的耦合。','追踪这个请求的数据流、失败分支和数据库操作。','解释数据关系与关键约束。','解释当前代码片段及其设计取舍。','分析构建和测试实践，列出需要验证的问题。','对比收藏笔记中的项目设计。'])[tab]
 $('question').oninput=()=>{$('preview').style.display='none';$('send').disabled=true}
 draw()
}
function redact(s){return s.replace(/-----BEGIN [^-]*PRIVATE KEY-----[\s\S]*?-----END [^-]*PRIVATE KEY-----/g,'[REDACTED]').replace(/^.*(?:password|api[_-]?key|secret|authorization|bearer\s|sk-[a-z0-9]{15}|[a-z]+:\/\/[^\s]+:[^\s]+@).*$/gim,'[REDACTED]')}
function preview(){
 const q=$('question').value.trim().slice(0,1700)
 if(!q)return
 let chunks=[],seen=new Set();if(tab===0&&tour)chunks.push('Selected path: '+(tour.r?.name||tour.steps[0].name)+'\n'+tour.steps.map(x=>x.name+' '+P.files[x.i].p+' L'+x.l).join('\n'));if($('answer').dataset.complete)chunks.push('Previous answer: '+$('answer').textContent.slice(0,1800))
 let rows=context.slice(0,6);if(tab===1)rows=[...context].sort((a,b)=>Number(!!a.declared)-Number(!!b.declared)).slice(0,6)
 if(tab===7)chunks.push(lib.notes.filter(n=>allNotes||n.project===P.id).slice(0,8).map(n=>n.name+'\n'+n.text.slice(0,1300)).join('\n'))
 if(!rows.length&&tab!==7)rows=P.tech.slice(0,4).map(t=>t.refs[0])
 for(let {i,l} of rows){
 let f=P.files[i],start=Math.max(0,l-5)
 if(seen.has(f.p+l))continue;seen.add(f.p+l)
 chunks.push(f.p+'\n'+f.s.split('\n').slice(start,start+28).map((line,k)=>(k+start+1)+' '+line.slice(0,240)).join('\n').slice(0,1950))
 }
 $('preview').value=q+'\n\n'+redact([P.name,$('main').querySelector('h1')?.textContent,labels()[tab],P.tech.slice(0,24).map(t=>t.name).join(', '),...chunks].join('\n\n')).slice(0,15500)
 $('preview').style.display='block';sizeHint()
}
function sizeHint(){
 let n=$('preview').value.length
 $('hint').textContent=n+' / 18000 '+tr('字符。可能含私有源码，发送前请检查。响应会在本地缓存。','characters. Check for private content before sending. Responses cached locally.')
 $('send').disabled=n>18000||!n
}
async function send(){
 if(!lib.configured)return configure()
 const ticket=viewId,out=$('answer'),sendBtn=$('send')
 if(request){request.abort();return}
 request=new AbortController();sendBtn.textContent=tr('停止','Stop');delete out.dataset.complete;out.textContent='…';$('saveAI').innerHTML=''
 try{
 const r=await fetch('/api',{method:'POST',headers,signal:request.signal,body:JSON.stringify({action:'ask',model:$('model').value,prompt:$('preview').value})})
 if(!r.ok)throw Error((await r.json()).error)
 out.textContent='';for await(let text of r.body.pipeThrough(new TextDecoderStream()))out.textContent+=text
 out.dataset.complete='1';if(ticket===viewId&&out.isConnected)$('saveAI').innerHTML=($('reading')?'<button class="primary full" onclick="expandReview()">'+tr('在正文中阅读','Read in article')+'</button>':'')+'<button class="border" onclick="noteDialog($(\'answer\').textContent)">'+tr('收藏回答','Save answer')+'</button>'
 }catch(e){out.textContent=e.name==='AbortError'?tr('已停止','Stopped'):e.message}
 finally{request=null;sendBtn.textContent=tr('发送','Send')}
}
init()
