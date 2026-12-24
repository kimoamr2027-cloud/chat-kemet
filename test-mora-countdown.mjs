import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const card=readFileSync('src/components/MoraChatCard.jsx','utf8')
const snippet=card.slice(card.indexOf('const time ='),card.indexOf('function useMoraCountdown')).replaceAll('export ','')
const left=new Function(snippet+'; return moraSecondsLeft')()
const created='2026-12-22 12:00:00.000Z', at=Date.parse(created.replace(' ','T'))
assert.equal(left(created,at),1800)
assert.equal(left(created,at+1799999),1)
assert.equal(left(created,at+1800000),0)
assert.equal(left('?',at),null)
const url='http://127.0.0.1:18146/api/'
async function call(path,token,body){
 const r=await fetch(url+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(token?{Authorization:token}:{})},body:body&&JSON.stringify(body)})
 const value=await r.json()
 if(!r.ok)throw Error(r.status+' '+value.message)
 return value
}
const password='OnlyLocalFixture-302'
const root=(await call('collections/_superusers/auth-with-password',null,{identity:'mora@example.test',password})).token
async function account(name){
 const u=await call('collections/users/records',root,{name,age:24,email:name.toLowerCase()+'@example.test',password,passwordConfirm:password})
 const {token}=await call('collections/users/impersonate/'+u.id,root,{duration:600})
 return {...u,token}
}
const [a,b,c]=await Promise.all(['Alice','Bob','Carol'].map(account))
const endpoint='kemet/mini/mora', room='kings'
const open=()=>call(endpoint,a.token,{action:'open',bet:50,hand:'rock',revision:0,room})
const accept=(user,id,where=room)=>call(endpoint,user.token,{action:'accept',id,room:where,hand:'scissors',bet:50,refundPercent:0})
const coin=async (u)=>(await call('collections/wallets/records/'+u.id,root)).coins
const read=(u,id)=>call('collections/moras/records/'+id,u.token)
const first=await open()
const pending=await read(b,first.id)
assert.equal(pending.status,'open')
assert(!pending.ah && !pending.aShow)
const startingBalance=await coin(a)
await assert.rejects(accept(b,first.id,'wrong-room'),/400/)
const settled=await Promise.allSettled([accept(b,first.id),accept(c,first.id)])
assert.equal(settled.filter(x=>x.status==='fulfilled').length,1)
assert.equal(settled.find(x=>x.status==='fulfilled').value.winner,a.id)
const end=await read(b,first.id)
assert.equal(end.status,'done')
assert.equal(end.aShow,'rock')
assert.equal(end.bh,'scissors')
assert.equal(await coin(a),startingBalance+100)
const expired=await open()
await call('fixture/age-mora',root,{id:expired.id})
const before=await coin(a)
await assert.rejects(accept(b,expired.id),/400.+وقت قبول/)
assert.equal((await read(b,expired.id)).status,'open')
assert.equal(await coin(a),before)
await call(endpoint,a.token,{action:'cancel',id:expired.id})
assert.equal(await coin(a),before+50)
assert.equal((await read(b,expired.id)).status,'cancel')
console.log('PASS: countdown, room, hidden hand, two-player settlement, duplicate acceptance, deadline and refund')
import {writeFileSync} from 'node:fs'
writeFileSync('mora-ui-fixture.json', JSON.stringify({ pending, end, me: b.id }))
