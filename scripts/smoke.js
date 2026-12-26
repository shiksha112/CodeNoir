import assert from 'node:assert/strict'
const base=new URL(process.argv[2]||'http://localhost:5173')
const jar=new Map()
async function check(path,status=200,body){
const r=await fetch(new URL(path,base),{method:body?'POST':'GET',signal:AbortSignal.timeout(20000),headers:{cookie:[...jar].map(([k,v])=>k+'='+v).join('; '),'X-CSRF-Token':jar.get('csrf')||'','Content-Type':'application/json'},body:JSON.stringify(body)})
assert.equal(r.status,status,path)
for(const cookie of r.headers.getSetCookie()){const [k,v]=cookie.split(';')[0].split('=');jar.set(k,v)}
console.info(path,status)
return r
}
for(const path of ['/healthz','/readyz'])assert.equal((await (await check(path)).json()).ok,true)
await check('/')
const {data}=await (await check('/api/public/stats')).json()
for(const k of ['publishedCases','detectives','casesSolved'])assert(Number.isInteger(data[k]))
await check('/api/cases',401)
await check('/api/auth/me?probe=1')
await check('/api/auth/guest',201,{})
assert(Array.isArray((await (await check('/api/cases')).json()).data))
