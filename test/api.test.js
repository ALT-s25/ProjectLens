import {test} from 'node:test'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
test('localhost API, persistence, mock DeepSeek stream and cache',{timeout:20000},async()=>{
 const dir=mkdtempSync(join(tmpdir(),'lens-test-'))
 const port=30000+Math.floor(Math.random()*10000)
 const origin='http://127.0.0.1:'+port
 const stub=`let count=0;globalThis.fetch=async(url,opts)=>{
 if(++count>1||url!=='https://api.deepseek.com/chat/completions'||opts.headers.Authorization!=='Bearer mock')throw Error('unexpected upstream')
 return new Response(['one','two'].map(content=>'data: '+JSON.stringify({choices:[{delta:{content}}]})+'\\n\\n').join('')+'data: [DONE]\\n\\n')};await import('./server.js')`
 const child=spawn(process.execPath,['--input-type=module','-e',stub],{env:{...process.env,PORT:String(port),LENS_DATA:dir,DEEPSEEK_API_KEY:'mock'}})
 try{
 await once(child.stdout,'data')
 const call=(action,b={},from=origin)=>fetch(origin+'/api',{method:'POST',headers:{origin:from,'x-lens':'1'},body:JSON.stringify({action,...b})})
 assert.equal((await call('list',{},'https://other.test')).status,400)
 let obj=await (await call('local',{name:'x',rows:[{p:'x.ts',s:'function a(){}'}]})).json()
 assert.equal((await (await call('open',{id:obj.id})).json()).files[0].symbols[0].name,'a')
 const ask=()=>call('ask',{model:'deepseek-flash',prompt:'test'})
 assert.equal(await (await ask()).text(),'onetwo')
 assert.equal((await ask()).headers.get('X-Lens-Cache'),'hit')
 await call('remove',{id:obj.id})
 assert.equal((await call('open',{id:obj.id})).status,400)
 }finally{child.kill()}
})
