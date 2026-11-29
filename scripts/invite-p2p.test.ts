import assert from 'node:assert/strict';
import { test } from 'node:test';
import { signal, CODE, roomCode } from '../signaling/protocol.mjs';
import { createRoomHub, type RoomConnection } from '../src/services/roomHub.ts';

test('the signaling bridge isolates simultaneous guests and expires rooms without a host', () => {
  const code=roomCode();
  assert.match(code,CODE);
  const create=signal(null,{action:'create'},1000);
  const room=create.room!;
  const host=create.data.host;
  const a=signal(room,{action:'reserve'},1001).data.ticket!;
  const b=signal(room,{action:'reserve'},1002).data.ticket!;
  assert.notEqual(a,b);
  assert.equal(signal(room,{action:'poll',host:a},1003).status,403);
  for (const ticket of [a,b])
    assert.equal(signal(room,{action:'offer',ticket,offer:{type:'offer',sdp:'v=0\r\n'+ticket}},1004).status,200);
  const offers=signal(room,{action:'poll',host},1005).data.offers!;
  assert.equal(offers.length,2);
  assert.equal(signal(room,{action:'answer',host,ticket:b,answer:{type:'answer',sdp:'v=0\r\nfor b'}},1008).status,200);
  assert.equal(signal(room,{action:'result',ticket:a},1010).data.answer,null);
  assert.equal(signal(room,{action:'result',ticket:b},1010).data.answer.sdp,'v=0\r\nfor b');
  assert.equal(signal(room,{action:'release',ticket:b},1011).status,200);
  assert.equal(signal(room,{action:'result',ticket:b},1011).status,404);
  assert.equal(signal(room,{action:'poll',host},100_000).status,404);
  assert.equal(signal(null,{action:'reserve'}).status,404);
});

test('the host controls encounters, admits at most 31 guests, and relays confirmed transfers only', () => {
  const code='000000000000012345678901';
  let hp=100;
  const hub=createRoomHub({code,confirmedTrades:true,lookupMob:(_peer,id)=>id==='mob-flaris-9'?{hp,maxHp:100,respawnMs:4000}:null});
  const link=(name:string, allowCreate=false,worldRevision='version')=>{
    const events:any[]=[];
    let receive:(raw:string)=>void, close:()=>void;
    let open=true;
    const peer={peerId:name,name,classType:'ELF',currentMapId:'flaris',worldRevision,x:123,z:123,rotY:0};
    const connection:RoomConnection={
      send:raw=>{const msg=JSON.parse(raw);events.push(msg);if(name==='host'&&msg.type==='mob:state')hp=msg.hp;},
      isOpen:()=>open,onMessage:handler=>{receive=handler;},onClose:handler=>{close=handler;},
    };
    hub.attach(connection,allowCreate);
    return {events,peer,send:(p:Record<string,unknown>)=>receive(JSON.stringify(p)),leave:()=>{open=false;close();}};
  };
  const h=link('host',true), g=link('guest'), stranger=link('stranger',false,'wrong');
  g.send({type:'room:create',peer:g.peer});assert.equal(g.events.length,0);
  h.send({type:'room:create',peer:h.peer,eventType:'free_trade'});
  assert.equal(h.events[0].room.code,code);
  stranger.send({type:'room:join',code,peer:stranger.peer});assert.equal(stranger.events.at(-1).type,'room:error');
  g.send({type:'room:join',code,peer:g.peer});
  for(let i=2;i<=32;i++){
    const p=link('p'+i);p.send({type:'room:join',code,peer:p.peer});
    assert.equal(p.events[0].type,i===32?'room:error':'room:state');
  }
  g.send({type:'mob:hit',id:'mob-flaris-999',damage:90,maxHp:1});assert.equal(hp,100);
  g.send({type:'mob:hit',id:'mob-flaris-9',damage:60,maxHp:1});assert.equal(hp,40);
  h.send({type:'mob:hit',id:'mob-flaris-9',damage:40,maxHp:1});assert.equal(g.events.at(-1).hp,0);
  h.send({type:'room:chat',text:'Hola'});assert.equal(g.events.at(-1).text,'Hola');
  const tradeId='00000000-0000-4000-8000-000000000001';
  h.send({type:'invite-trade:offer',tradeId,targetPeerId:'guest',zen:123});
  assert.equal(g.events.at(-1).type,'invite-trade:offer');
  h.send({type:'invite-trade:commit',tradeId,zen:123});assert.equal(g.events.at(-1).type,'invite-trade:offer');
  g.send({type:'invite-trade:accept',tradeId});assert.equal(h.events.at(-1).type,'invite-trade:accepted');
  h.send({type:'invite-trade:commit',tradeId,zen:1});assert.equal(g.events.at(-1).type,'invite-trade:offer');
  h.send({type:'invite-trade:commit',tradeId,zen:123});assert.equal(g.events.at(-1).type,'invite-trade:deliver');
  h.send({type:'invite-trade:saved',tradeId});assert.equal(h.events.at(-1).type,'invite-trade:accepted');
  g.send({type:'invite-trade:saved',tradeId});assert.equal(h.events.at(-1).type,'invite-trade:done');
  h.leave();assert.equal(g.events.at(-1).type,'room:ended');
});
