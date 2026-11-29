// Chromium de pruebas, con bun run dev en localhost:3000 y Wrangler local en :8787.
// Ejecutar: coderabbit-agent-browser eval --stdin < scripts/check-invite-webrtc.js
(async()=>{
const original=window.fetch;
window.fetch=(url,opts)=>original(new URL(url,location.href).pathname.startsWith('/api/invite/')?new URL(new URL(url,location.href).pathname,'http://localhost:8787'):url,opts);
try{
const {PeerRoom,publicRooms}=await import('/src/services/peerRoom.ts');
for(const offline of [false,true]){
const a=[],b=[],peer=id=>({peerId:id,name:id,level:1,classType:'DK',currentMapId:'flaris',x:1,z:1,rotY:0});
let hp=100;const h=new PeerRoom(s=>{const m=JSON.parse(s);a.push(m);if(m.type==='mob:state')hp=m.hp},()=>{},()=>({hp,maxHp:100,respawnMs:4000}));
const g=new PeerRoom(s=>b.push(JSON.parse(s)),s=>b.push({lost:s}));
const wait=async f=>{for(let i=0;i<150;i++){if(f())return;await new Promise(r=>setTimeout(r,50))}throw Error('timeout:'+JSON.stringify(b.slice(-2)))};
try{
await h.create({type:'room:create',peer:peer('fixtureH')},offline,!offline);
const code=a[0].room.code,p={type:'room:join',code,peer:peer('fixtureG')};
if(!offline){if(!(await publicRooms()).includes(code))throw Error('directory');await g.join(code,p)}
else{await g.completeManual(await h.answerManual(await g.prepareManual(code,p)))}
await wait(()=>b.some(m=>m.room?.peers.length===2));
g.send({type:'peer:update',patch:{...peer('fixtureG'),x:14,appearanceId:'fixture',equipment:[{id:'appearance-fixture'}]}});await wait(()=>a.some(m=>m.peer?.x===14 && m.peer.equipment?.[0]?.id==='appearance-fixture'));
h.send({type:'room:chat',text:'prueba'});await wait(()=>b.some(m=>m.text==='prueba'));
g.send({type:'mob:hit',id:'mob-flaris-1',maxHp:100,damage:100});await wait(()=>b.some(m=>m.hp===0));
h.send({type:'event:start',eventType:'kundun_boss'});await wait(()=>b.some(m=>m.room?.activeEvent));
const id=crypto.randomUUID(),offer={tradeId:id,targetPeerId:'fixtureG',zen:22};
h.send({type:'invite-trade:offer',...offer});await wait(()=>b.some(m=>m.type==='invite-trade:offer'));
g.send({type:'invite-trade:accept',tradeId:id});await wait(()=>a.some(m=>m.type==='invite-trade:accepted'));
h.send({type:'invite-trade:commit',...offer});await wait(()=>b.some(m=>m.type==='invite-trade:deliver'));
g.send({type:'invite-trade:saved',tradeId:id});await wait(()=>a.some(m=>m.type==='invite-trade:done'));
h.close();await wait(()=>b.some(m=>m.lost||m.type==='room:ended'));
}finally{g.close();h.close()}
}
return 'OK online y manual: directorio, movimiento, chat, muerte, evento y desconexión';
}finally{window.fetch=original}})()
