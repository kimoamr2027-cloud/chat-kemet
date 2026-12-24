import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { GC_GAMES, roomInviteGame } from './src/gamecenter/registry.js'
const spy = GC_GAMES.find((game) => game.id === 'who-is-the-spy')
spy.versions['0.9.0'] = spy.versions[spy.latest]
const config = { games: { [spy.id]: { on: true, ver: '0.9.0' } } }
assert.equal(roomInviteGame(config, spy.id).ver, '0.9.0')
assert.equal(roomInviteGame({ games: { [spy.id]: { on: true, ver: 'invalid' } } }, spy.id).ver, spy.latest)
assert.equal(roomInviteGame({ games: { [spy.id]: { on: true, maint: true } } }, spy.id), null)
assert.equal(roomInviteGame({ games: { [spy.id]: { on: false } } }, spy.id), null)
assert.equal(roomInviteGame({ games: { 'lucky-gems': { on: true } } }, 'lucky-gems', true), null)
const src=readFileSync('src/gamecenter/SpyRoomCard.jsx','utf8')
const snippet=src.slice(src.indexOf('const LOBBY_WINDOW'),src.indexOf('export function useSpyRoomLobby')).replaceAll('export function','function')
const { spyLobbyCard, insertSpyLine }=new Function(snippet+';return {spyLobbyCard,insertSpyLine}')()
const lobby={id:'lobby1',created:1000,status:'lobby',max:3,host:'a',priv:true,inv:['b'],seats:[{u:'a'},null]}
assert.equal(spyLobbyCard(lobby,'outsider',1500),null)
assert.equal(spyLobbyCard(lobby,'b',1500).remaining,2)
const after=spyLobbyCard({...lobby,seats:[{u:'a'},{u:'b'}],inv:[]},'b',1500)
assert.equal(after.joined,true)
assert.equal(after.count,2)
assert.equal(after.remaining,1)
assert.equal(spyLobbyCard(lobby,'b',1000+20*60000),null)
assert.deepEqual(insertSpyLine([{id:'before',at:900},{id:'after',at:1100}],after).map(x=>x.id),['before','spy:lobby1','after'])
assert.equal(spyLobbyCard({...lobby,priv:false,status:'live'},'outsider',1500).status,'live')
console.log('PASS: configured versions, disabled and maintenance gates, lobby privacy, capacity, expiry, chronological placement')
