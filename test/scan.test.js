import test from 'node:test'
import assert from 'node:assert/strict'
import {scan,analyze,clean} from '../analyze.js'
import {readFileSync} from 'node:fs'
import {unzipSync} from 'fflate'
test('relative imports, routes and unique candidates',()=>{
 const a=analyze([{p:'a.ts',s:"import {create} from './b'; router.post('/add',()=>create())"},{p:'b.ts',s:'export function create(){}'}])
 assert.equal(a.edges.length,1)
 assert.equal(a.files[0].routes[0].name,'POST /add')
 assert.equal(a.files[0].calls.at(-1).target.i,1)
})
test('Python, JS, Java',()=>{
 for(const [p,s] of [['a.java','class Foo { void hello(){} }'],['a.py','def hello(): pass'],['a.js','const hello = ()=>{}']])assert.ok(scan({p,s}).symbols.some(r=>r.name==='hello'))
})
test('exclude secrets, ignored files and unsafe paths',()=>{
 assert.deepEqual(clean(['.projectlensignore','node_modules/a.js','secret.js','a.ts','ok.py','../a.py','.env'].map(p=>({p,s:'a.ts'}))).map(f=>f.p),['ok.py'])
})
test('RealWorld index',()=>{
 const rows=Object.entries(unzipSync(readFileSync('realworld.zip'))).map(([p,s])=>({p:p.split('/').slice(1).join('/'),s:Buffer.from(s).toString()}))
 let a=analyze(rows)
 assert.equal(a.files.flatMap(f=>f.routes).length,20)
 assert.equal(a.files.find(f=>f.p.endsWith('schema.prisma')).models.length,4)
 let c=a.files.find(f=>f.p.endsWith('article.controller.ts')).calls.find(c=>c.name==='createArticle')
 assert.equal(c.target.l,162)
})
import {connect} from '../connect.js'
test('single index drives route, technology and model; switching snapshots is isolated',()=>{
 const rows=Object.entries(unzipSync(readFileSync('realworld.zip'))).map(([p,s])=>({p:p.split('/').slice(1).join('/'),s:Buffer.from(s).toString()}))
 const a=analyze(rows),b=connect(a)
 const create=b.routes.find(r=>r.name==='POST /api/articles')
 assert.ok(create.steps.some(s=>s.name==='prisma.article.create'&&s.l===197))
 assert.ok(create.tech.some(i=>a.tech[i].name==='express-jwt'))
 assert.equal(b.models[create.models[0]].name,'Article')
 const next=connect(analyze([{p:'main.py',s:'from fastapi import FastAPI\napp=FastAPI()\n@app.get("/health")\ndef ok(): return True'}]))
 assert.deepEqual(next.routes.map(r=>r.name),['GET /health'])
 assert.equal(next.models.length,0)
})
