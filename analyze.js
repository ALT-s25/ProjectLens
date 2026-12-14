import ast from '@ast-grep/napi'
import java from '@ast-grep/lang-java'
import python from '@ast-grep/lang-python'
import ignore from 'ignore'
import {posix as path} from 'node:path'
import {createHash} from 'node:crypto'
ast.registerDynamicLanguage({java,python})
export const hash=s=>createHash('sha256').update(s).digest('hex')
export const supported=p=>!/(^|\/)(\.git|node_modules|dist|vendor|target|build|\.venv|coverage|\.next|__pycache__|\.env[^/]*)(\/|$)|\.min\.js$|credentials|secret|private[-_]key/i.test(p)&&/(\.(?:ts|tsx|js|jsx|mjs|cjs|py|java|prisma|sql|vue|md)|(?:^|\/)(?:package\.json|pom\.xml|build\.gradle|requirements\.txt|pyproject\.toml|Dockerfile|\.projectlensignore))$/i.test(p)
export function clean(rows){
 const ig=ignore().add(rows.find(r=>r.p==='.projectlensignore')?.s||'')
 const map=new Map();let size=0
 for(const {p,s} of rows){
 if(typeof p!=='string'||typeof s!=='string'||p.length>350||p.startsWith('/')||p.includes('\\')||p.split('/').some(v=>!v||v==='.'||v==='..')||!supported(p)||ig.ignores(p)||p==='.projectlensignore'||s.includes('\0')||Buffer.byteLength(s)>524288)continue
 if((size+=Buffer.byteLength(s))>12582912||map.size>=1200)throw Error('项目超出 1200 个文件或 12 MiB，请选择子目录')
 map.set(p,{p,s})
 }
 if(!map.size)throw Error('没有匹配的源码或项目配置')
 return [...map.values()]
}
const langs={js:'JavaScript',jsx:'JavaScript',mjs:'JavaScript',cjs:'JavaScript',ts:'TypeScript',tsx:'Tsx',java:'java',py:'python'}
const decl=new Set(['class_declaration','interface_declaration','method_declaration','function_declaration','function_definition','class_definition','method_definition','constructor_declaration'])
export function scan({p,s}){
 const lang=langs[path.extname(p).slice(1)],symbols=[],calls=[],imports=[],routes=[],models=[],deps=[],checks=[]
 const row=(name,l)=>({name,l})
 const lines=s.split('\n')
 if(lang){
 const root=ast.parse(lang,s).root(),todo=[root]
 let count=0
 while(todo.length&&++count<110000){
 const n=todo.pop(),k=n.kind(),l=n.range().start.line+1
 if(decl.has(k)||k==='variable_declarator'&&['arrow_function','function_expression'].includes(n.field('value')?.kind())){
 const v=n.field('name')?.text()
 if(v)symbols.push({...row(v,l),end:n.range().end.line+1})
 }
 if(['call_expression','call','method_invocation'].includes(k)){
 const fn=(n.field('function')||n.field('name'))?.text()||''
 if(fn&&fn.length<130)calls.push(row(fn,l))
 if(fn==='require' ||fn==='import'){let m=n.text().match(/\(\s*['"]([^'"]+)/);if(m)imports.push(row(m[1],l))}
 if(/^(app|router|fastify|server|bp)\.(get|post|put|patch|delete|route)$/i.test(fn)){
 let m=n.text().match(/\(\s*['"`]([^'"`]+)/)
 if(m)routes.push({...row(fn.split('.')[1].toUpperCase()+' '+m[1],l),auth:n.text().slice(0,170).match(/auth\.(required|optional)/)?.[1],end:n.range().end.line+1})
 }
 }
 if(['import_statement','import_from_statement','import_declaration','export_statement'].includes(k)){
 let v=n.field('source')?.text()?.slice(1,-1)
 if(lang==='java'||lang==='python')v=n.text().match(/^(?:from|import)\s+(?:static\s+)?([.\w]+)/)?.[1]
 if(v)imports.push(row(v,l))
 }
 for(const c of n.children().reverse())if(c.isNamed())todo.push(c)
 }
 if(count>=110000)checks.push(row('文件过于复杂，语法树只扫描了部分节点',1))
 }
 function addDep(name,version,l){deps.push({name,version:String(version||''),l})}
 if(p.endsWith('package.json'))try{let o=JSON.parse(s);for(const [name,v] of Object.entries({...o.devDependencies,...o.dependencies}))addDep(name,v,lines.findIndex(x=>x.includes('"'+name+'"'))+1||1)}catch{checks.push(row('package.json 无法解析',1))}
 lines.forEach((line,i)=>{
 let l=i+1,m
 if(p.endsWith('requirements.txt')&&(m=line.match(/^([\w.-]+)\s*(.*)/)))addDep(m[1],m[2],l)
 if(p.endsWith('pom.xml')&&(m=line.match(/<artifactId>([^<]+)/)))addDep(m[1],'',l)
 if(p.endsWith('build.gradle')&&(m=line.match(/(?:implementation|api)\s*\(?['"][^:]+:([^:]+):([^'"]+)/)))addDep(m[1],m[2],l)
 if(p.endsWith('.java')&&(m=line.match(/@(Get|Post|Put|Patch|Delete|Request)Mapping\s*(?:\(\s*(?:value\s*=\s*)?"([^"]*)")?/)))routes.push(row(m[1].toUpperCase()+' '+(m[2]||'/'),l))
 if(/\.(prisma|sql)$/i.test(p)&&(m=line.match(/^\s*(?:model|create\s+table(?:\s+if\s+not\s+exists)?)\s+["`]?([\w.]+)/i)))models.push(row(m[1],l))
 if(p.endsWith('.prisma')&&(m=line.match(/provider\s*=\s*"(postgresql|sqlite|mysql|mongodb|sqlserver)"/)))addDep(m[1],'',l)
 if(p.endsWith('.py')&&(m=line.match(/^class (\w+)\((?:models\.Model|Base)\)/)))models.push(row(m[1],l))
 if(p.endsWith('.java')&&/@Entity\b/.test(line))models.push(row(path.basename(p,'.java'),l))
 if(/\bawait\s+await\b/.test(line))checks.push(row('重复的 await，可核对是否多余',l))
 if(/\b(TODO|FIXME)\b/.test(line))checks.push(row('待办标记',l))
 })
 return {p,lang:lang||'Other',imports,symbols,calls:calls.slice(0,2500),routes,models,deps,checks,lines:lines.length}
}
export function analyze(rows,read=scan){
 let files=clean(rows).map(f=>({...read(f),s:f.s}))
 let index=new Map(files.map((f,i)=>[f.p,i])),edges=[],tech=new Map(),names=new Map()
 function add(key,i,l,version,declared){
 if(!key||key.length>110)return
 if(!tech.has(key))tech.set(key,{name:key,refs:[],version:''})
 let t=tech.get(key);if(version)t.version=version
 t.refs.push({i,l,declared})
 }
 files.forEach((f,i)=>{
 for(let d of f.deps)add(d.name,i,d.l,d.version,true)
 for(let sym of f.symbols){if(!names.has(sym.name))names.set(sym.name,[]);names.get(sym.name).push({i,l:sym.l})}
 for(let {name,l} of f.imports){
 let rel=name.startsWith('.'),target=rel?path.normalize(path.join(path.dirname(f.p),name)):name
 let j
 if(['java','python'].includes(f.lang)){
 let mod=name.replace(/^\.+/,'').replaceAll('.','/')
 let options=files.flatMap((v,k)=>v.p.endsWith('/'+mod+path.extname(f.p))||v.p===mod+path.extname(f.p)?[k]:[])
 if(options.length===1)j=options[0]
 }else if(rel){
 for(let ext of ['','.ts','.js','.tsx','.jsx','.mjs','.cjs','.vue','/index.ts','/index.js','/index.tsx']){
 j=index.get(target+ext)??index.get(target.replace(/\.js$/,'')+ext);if(j!==undefined)break
 }}
 if(j!==undefined&&i!==j)edges.push({i,j,l})
 else if(!rel&&j===undefined)add(f.lang==='python'?name.split('.')[0]:name.split('/').slice(0,name.startsWith('@')?2:1).join('/'),i,l,'',false)
 }
 })
 for(let f of files)for(let c of f.calls){let matches=names.get(c.name.split('.').pop());if(matches?.length===1)c.target=matches[0]}
 return {files,edges,tech:[...tech.values()].sort((a,b)=>b.refs.length-a.refs.length)}
}
