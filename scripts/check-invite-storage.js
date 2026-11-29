// Solo en un perfil de prueba: crea dos personajes ficticios en IndexedDB.
// Con bun run dev abierto: coderabbit-agent-browser eval --stdin < scripts/check-invite-storage.js
(async()=>{
const d=await import('/src/db/dexieStore.ts'), a=await d.createCharacterForAccount('fixture','Emisor','DK','male'), b=await d.createCharacterForAccount('fixture','Receptor','ELF','female');
const eq=(x,y)=>{if(x!==y)throw Error(JSON.stringify([x,y]))};
const seed=(await d.getItemsForCharacter(a.id)).find(i=>i.slot==='weapon');
const item={...seed,id:crypto.randomUUID(),isEquipped:false};
await d.db.items.put(item);
for(const asset of [{zen:321},{item}]){
const offer={...asset,tradeId:crypto.randomUUID(),targetPeerId:b.id,fromPeerId:a.id,fromPeerName:a.name};
await d.approveInviteTransfer(b.id,offer);
await d.reserveInviteTransfer(a.id,offer);d.db.close();await d.db.open();
eq((await d.pendingInviteTransfers(a.id))[0].tradeId,offer.tradeId);
await d.reserveInviteTransfer(a.id,offer);
eq(await d.receiveInviteTransfer(b.id,offer),true);d.db.close();await d.db.open();
eq(await d.receiveInviteTransfer(b.id,offer),true);
await d.completeInviteTransfer(a.id,offer.tradeId);
let denied=false;try{await d.reserveInviteTransfer(a.id,offer)}catch{denied=true}eq(denied,true);
eq((await d.pendingInviteTransfers(a.id)).length,0);
if(asset.item){
eq(await d.db.items.get(item.id),undefined);
eq((await d.getItemsForCharacter(b.id)).filter(i=>i.id.endsWith(offer.tradeId)).length,1)
}}
eq((await d.db.characters.get(a.id)).zen,a.zen-321);eq((await d.db.characters.get(b.id)).zen,b.zen+321);
return 'OK: Zen y objeto, reapertura tras débito y entrega antes del recibo, sin duplicación';
})()
