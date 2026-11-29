// Run against a disposable local Worker: node scripts/directory-check.mjs
import assert from 'node:assert/strict';
import {roomCode} from '../signaling/protocol.mjs';
const base='http://localhost:8787/api/invite/';
const origin='https://flyffgro-u-3.github.io';
const list=async()=> (await (await fetch(base+'rooms',{headers:{Origin:origin}})).json()).rooms;
const send=(code,action,data={})=>fetch(base+'signal',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({code,action,...data})});
assert.equal((await fetch(base+'rooms',{headers:{Origin:'https://example.invalid'}})).status,403);
assert.equal((await fetch(base+'signal',{method:'OPTIONS',headers:{Origin:origin}})).headers.get('Access-Control-Allow-Origin'),origin);
for(const listed of [false,true]){
  const code=roomCode(), create=await send(code,'create',{listed});assert.equal(create.status,201);
  const {host}=await create.json();
  try {
    assert.equal((await list()).includes(code),listed);
    if (!listed) continue;
    const tickets=[];
    for(let i=0;i<31;i++){
      const res=await send(code,'reserve');assert.equal(res.status,201);
      const {ticket}=await res.json();tickets.push(ticket);
      assert.equal((await send(code,'offer',{ticket,offer:{type:'offer',sdp:'v=0'+'a'.repeat(5000)}})).status,200);
    }
    assert.equal((await send(code,'reserve')).status,409);
    assert.equal((await (await send(code,'poll',{host})).json()).offers.length,31);
    assert.equal((await send(code,'release',{ticket:tickets[0]})).status,200);
  }finally{assert.equal((await send(code,'close',{host})).status,200)}
  assert.ok(!(await list()).includes(code));
}
console.log('Directorio, CORS y 31 ofertas concurrentes: OK');
