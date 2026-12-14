/** Project-scoped cross references. Rebuilt from the same saved index on every open. */
export function connect(project){
 const {files,edges,tech}=project
 const incoming=files.map(()=>[]),out=files.map(()=>[]),techAt=files.map(()=>[])
 for(const edge of edges){incoming[edge.j].push(edge);out[edge.i].push(edge)}
 const models=files.flatMap((f,i)=>f.models.map(m=>({...m,i})))
 const byName=new Map()
 for(const [idx,m] of models.entries()){
   const key=m.name.toLowerCase()
   if(!byName.has(key)||files[m.i].p.endsWith('.prisma'))byName.set(key,idx)
 }
 for(const [j,t] of tech.entries()){
   t.uses=[]
   for(const r of t.refs){
     if(r.declared)continue
     const f=files[r.i]
     techAt[r.i].push(j)
     const line=f.s.split('\n')[r.l-1]||''
     const binding=line.match(/(?:import\s+(?:\* as\s+)?|(?:const|let|var)\s+)([\w$]+)/)?.[1]
     const names=[binding,...(line.match(/\{([^}]+)\}/)?.[1]||'').split(',').map(x=>x.trim().split(/\s+as\s+/).pop())].filter(Boolean)
     for(const c of f.calls.filter(c=>names.includes(c.name.split('.')[0])).slice(0,6))t.uses.push({i:r.i,l:c.l,name:c.name})
   }
 }
 function mount(i){
   const sites=[]
   for(const edge of incoming[i]){
     const src=files[edge.i].s,lines=src.split('\n')
     const local=lines[edge.l-1]?.match(/(?:import\s+|const\s+)(\w+)/)?.[1]
     if(!local)continue
     for(const m of src.matchAll(/\.use\(\s*['"]([^'"]+)['"]\s*,\s*(\w+)\s*\)/g)){
       const prior=src.slice(0,m.index),varName=m[2]
       const init=prior.matchAll(/(?:const|let|var)\s+(\w+)\s*=\s*Router\(\)([^;]*)/g)
       const chain=[...init].some(x=>x[1]===varName&&x[2].replace(/\s/g,'').includes('.use('+local+')'))
       if(local===varName||chain)sites.push({prefix:m[1],i:edge.i,l:prior.split('\n').length})
     }
   }
   return sites.length===1?sites[0]:null
 }
 const mounts=files.map((f,i)=>f.routes.length?mount(i):null)
 const routes=files.flatMap((f,i)=>f.routes.map(r=>{
   const filesInPath=new Set([i]),steps=[],modelIds=new Set(),mount=mounts[i]
   const name=mount?r.name.replace(' /',' '+mount.prefix.replace(/\/$/,'')+'/'):r.name
   const add=(name,i,l)=>steps.push({name,i,l})
   if(mount)add(mount.prefix,mount.i,mount.l)
   add(r.name,i,r.l)
   if(r.auth){
     for(const e of out[i]){
       const g=files[e.j],n=g.s.split('\n').findIndex(v=>v.trim().startsWith(r.auth+':'))
       if(n>=0){add('auth.'+r.auth,e.j,n+1);filesInPath.add(e.j);break}
     }
   }
   function visit(c,j){
     if(steps.length>=32)return
     const match=c.name.match(/^prisma\.(\w+)\.(\w+)/)
     if(match){
       const id=byName.get(match[1].toLowerCase())
       if(id!==undefined)modelIds.add(id)
     }
     if(c.target||match||/repository|\.save$|\.query$|\.find|\.create$|\.delete$|\.update$|\.json$|\.send$|\.status$|\.end$/i.test(c.name)){
       if(c.name.length<85)add(c.name,j,c.l)
     }
   }
   for(const c of f.calls.filter(c=>c.l>=r.l&&c.l<=(r.end||r.l+12))){
     visit(c,i)
     if(!c.target||steps.length>=32)continue
     const {i:j,l}=c.target,g=files[j],fn=g.symbols.find(x=>x.l===l)
     if(!fn||j===i&&l===r.l)continue
     filesInPath.add(j);add(fn.name+'()',j,l)
     for(const nested of g.calls)if(nested.l>=l&&nested.l<=fn.end)visit(nested,j)
   }
   const related=new Set([...filesInPath].flatMap(j=>techAt[j]))
   if(steps.some(s=>s.name.startsWith('prisma.'))){
     for(const j of filesInPath)for(const e of out[j])for(const t of techAt[e.j])if(tech[t].name==='@prisma/client')related.add(t)
   }
   return {...r,name,local:r.name,i,steps,models:[...modelIds],tech:[...related]}
 }))
 return {routes,models,techAt:techAt.map(a=>[...new Set(a)])}
}
