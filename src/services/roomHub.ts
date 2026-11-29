import { type InviteTransfer, validInviteAsset, validTradeId } from './inviteTrade.ts';
import type { AsyncDuelChallenge, AsyncDuelRecord, EventType, MuItem, RoomPeer, RoomState, SharedLedgerEntry, TransportMode } from '../types/game.ts';

export interface RoomConnection {
  send(message: string): void;
  isOpen(): boolean;
  onMessage(handler: (message: string) => void): void;
  onClose(handler: () => void): void;
}

interface ServerRoom {
  code: string;
  manual?:boolean;
  eventType: EventType;
  hostPeerId: string;
  hostName: string;
  transport: TransportMode;
  activeEvent: boolean;
  eventWave: number;
  bossHp: number;
  bossMaxHp: number;
  peers: Map<string, { peer: RoomPeer; ws: RoomConnection }>;
  sharedFeed: SharedLedgerEntry[];
  encounters: Map<string,{hp:number; reset:number}>;
  pendingTrades: Map<string,{ sender: string; recipient: string; item: MuItem; entry: SharedLedgerEntry }>;
  tradedItems: Set<string>;
  createdAt: number;
}

function generateRoomCode(): string {
  let code = '';
  while (code.length < 32) {
    for (const n of crypto.getRandomValues(new Uint8Array(40))) {
      if (n < 250) code += String(n % 10);
      if (code.length === 32) break;
    }
  }
  return code;
}

function serializeRoom(room: ServerRoom, compact=false): RoomState {
  return {
    code: room.code,
    manual:room.manual,
    hostTime:compact?Date.now():undefined,
    eventType: room.eventType,
    hostPeerId: room.hostPeerId,
    hostName: room.hostName,
    transport: room.transport,
    activeEvent: room.activeEvent,
    eventWave: room.eventWave,
    bossHp: room.bossHp,
    bossMaxHp: room.bossMaxHp,
    peers: Array.from(room.peers.values()).map(({peer})=>{
      if(!compact) return peer;
      const {equipment:_gear,nearby:_mobs,...base}=peer;
      return base;
    }),
    sharedFeed: room.sharedFeed.slice(-30),
  };
}

function broadcastRoom(room: ServerRoom, payload: Record<string, unknown>, excludePeerId?: string) {
  const message = JSON.stringify(payload);
  for (const [peerId, entry] of room.peers.entries()) {
    if (excludePeerId && peerId === excludePeerId) continue;
    if (entry.ws.isOpen()) {
      entry.ws.send(message);
    }
  }
}

export function createRoomHub(options: {
  transport?: TransportMode;
  code?: string;
  confirmedTrades?: boolean;
  manual?:boolean;
  lookupMob?: (peer:RoomPeer,id:string)=>{hp:number;maxHp:number;respawnMs:number}|null;
  onChallenge?: (challenge: AsyncDuelChallenge) => void;
  onDuel?: (record: AsyncDuelRecord) => void;
} = {}) {
  const rooms = new Map<string, ServerRoom>();
  const deals = new Map<string,{ offer:InviteTransfer; phase:'offer'|'accepted'|'sent' }>();
  const say = (conn:RoomConnection,msg:Record<string,unknown>)=>{
    if(conn.isOpen()) conn.send(JSON.stringify(msg));
  };
  function attach(ws: RoomConnection, allowCreate = true) {
    let currentRoomCode: string | null = null;
    let currentPeerId: string | null = null;

    ws.onMessage(raw => {
      try {
        const msg = JSON.parse(raw) as {
          type: string;
          [key: string]: unknown;
        };

        if (msg.type === 'room:create') {
          if (!allowCreate) return;
          const peer = msg.peer as RoomPeer;
          if (currentRoomCode && currentPeerId && rooms.get(currentRoomCode)?.peers.get(currentPeerId)?.ws === ws) return;
          if (!peer || typeof peer.peerId !== 'string' || !peer.peerId || typeof peer.name !== 'string') return;
          if (options.confirmedTrades && (peer.name.length>80 || peer.peerId.length>64 ||
              ![peer.x,peer.z,peer.rotY].every(Number.isFinite) ||
              !['DK','DW','ELF','DL','MG'].includes(peer.classType) ||
              !['flaris','robledal','puerto_bruma','crater_ceniza'].includes(peer.currentMapId))) {
            say(ws,{type:'room:error',message:'El personaje no puede entrar a esta sala.'}); return;
          }
          const eventType = (msg.eventType as EventType) || 'blood_castle';
          const transport = options.transport || (msg.transport as TransportMode) || 'wifi';
          let code = options.code ?? generateRoomCode();
          while (rooms.has(code)) {
            code = generateRoomCode();
          }

          const room: ServerRoom = {
            code,
            manual:options.manual,
            eventType,
            hostPeerId: peer.peerId,
            hostName: peer.name,
            transport,
            activeEvent: false,
            eventWave: 1,
            bossHp: 1200,
            bossMaxHp: 1200,
            peers: new Map(),
            sharedFeed: [],
            encounters: new Map(), pendingTrades: new Map(),
            tradedItems: new Set(),
            createdAt: Date.now(),
          };
          const hostPeer: RoomPeer = { ...peer, role: 'host', transport };
          room.peers.set(peer.peerId, { peer: hostPeer, ws });
          rooms.set(code, room);

          currentRoomCode = code;
          currentPeerId = peer.peerId;

          ws.send(JSON.stringify({ type: 'room:state', room: serializeRoom(room,options.confirmedTrades) }));
          return;
        }

        if (msg.type === 'room:join') {
          const code = String(msg.code || '').trim().toUpperCase();
          const peer = msg.peer as RoomPeer;
          if (currentRoomCode && currentPeerId && rooms.get(currentRoomCode)?.peers.get(currentPeerId)?.ws === ws) return;
          if (!peer || typeof peer.peerId !== 'string' || !peer.peerId || typeof peer.name !== 'string') return;
          if (options.confirmedTrades && (peer.name.length>80 || peer.peerId.length>64 ||
              ![peer.x,peer.z,peer.rotY].every(Number.isFinite) ||
              !['DK','DW','ELF','DL','MG'].includes(peer.classType) ||
              !['flaris','robledal','puerto_bruma','crater_ceniza'].includes(peer.currentMapId))) {
            say(ws,{type:'room:error',message:'El personaje no puede entrar a esta sala.'}); return;
          }
          const transport = options.transport || (msg.transport as TransportMode) || 'wifi';
          const room = rooms.get(code);
          if (!room || room.peers.has(peer.peerId) || room.peers.size >= 32) {
            ws.send(
              JSON.stringify({
                type: 'room:error',
                message: room?.peers.size===32 ? "El servidor ya tiene 32 jugadores." : "La sala no existe o tu personaje ya está conectado.",
              }),
            );
            return;
          }

          const host=room.peers.get(room.hostPeerId)?.peer;
          if (options.confirmedTrades && peer.worldRevision!==host?.worldRevision) {
            say(ws,{type:'room:error',message:'Los mapas tienen revisiones distintas. Actualiza el juego y vuelve a intentarlo.'});return;
          }
          const guestPeer: RoomPeer = { ...peer, role: 'guest', transport };
          room.peers.set(peer.peerId, { peer: guestPeer, ws });
          currentRoomCode = code;
          currentPeerId = peer.peerId;

          broadcastRoom(room, { type: 'room:state', room: serializeRoom(room,options.confirmedTrades) });
          if (options.confirmedTrades) {
            // A full 32-player roster must fit one WebRTC message. Send equipment separately.
            if (guestPeer.equipment?.length) broadcastRoom(room,{type:'peer:moved',peer:guestPeer},currentPeerId);
            for (const [id,{peer}] of room.peers) {
              if(id===currentPeerId || !peer.equipment?.length)continue;
              const {nearby:_mobs,...appearance}=peer;
              say(ws,{type:'peer:moved',peer:appearance});
            }
          }
          for (const [id,state] of room.encounters) {
            if (state.hp===0 && state.reset<=Date.now()) continue;
            if (!host || (!id.startsWith('mob-'+host.currentMapId+'-') && !id.startsWith('event-'+host.currentMapId+'-'))) continue;
            say(ws,{type:'mob:state',id,hp:state.hp,mapId:host.currentMapId,reward:false});
          }
          return;
        }

        if (!currentRoomCode || !currentPeerId) return;
        const room = rooms.get(currentRoomCode);
        if (!room || room.peers.get(currentPeerId)?.ws !== ws) return;

        if (msg.type === 'mob:hit') {
          const peer = room.peers.get(currentPeerId)!.peer, id = String(msg.id);
          const event=id.startsWith('event-'+peer.currentMapId+'-') && /^event-[a-z_]+-[a-z]+-\d{1,2}-\d{13}$/.test(id);
          if (!event && !(id.startsWith('mob-'+peer.currentMapId+'-') && /^mob-[a-z_]+-\d{1,5}$/.test(id))) return;
          const max = Number(msg.maxHp), damage = Number(msg.damage);
          if (!Number.isSafeInteger(max)||max<=0||!Number.isSafeInteger(damage)||damage<=0) return;
          const now = Date.now(), prev = room.encounters.get(id);
          if (prev?.hp===0 && prev.reset>now) return;
          const mob = options.lookupMob?.(peer,id);
          if (options.lookupMob && !mob) return;
          if (mob && mob.hp<=0) return;
          const hp = Math.max(0, (mob?.hp ?? (prev && prev.hp>0 ? prev.hp : max)) - damage);
          if (room.encounters.size>=4096) {
            for (const [key,state] of room.encounters) if (state.reset && state.reset<=now) room.encounters.delete(key);
            if (room.encounters.size>=4096) room.encounters.delete(room.encounters.keys().next().value!);
          }
          room.encounters.set(id,{hp,reset:hp===0 ? now+(mob?.respawnMs ?? (event ? 4800000 : 4000)) : 0});
          broadcastRoom(room,{type:'mob:state',id,hp,mapId:peer.currentMapId,reward:true});
          return;
        }
        if (msg.type === 'peer:update') {
          const entry = room.peers.get(currentPeerId);
          if (!entry) return;
          const patch = msg.patch as Partial<RoomPeer>;
          if (!patch || typeof patch!=='object') return;
          if (options.confirmedTrades) {
            if (![patch.x,patch.z,patch.rotY].every(Number.isFinite) || typeof patch.currentMapId!=='string' ||
                !['flaris','robledal','puerto_bruma','crater_ceniza'].includes(patch.currentMapId)) return;
            if (patch.equipment && (!Array.isArray(patch.equipment) || patch.equipment.length>16)) return;
          }
          if (patch.nearby) patch.nearby = currentPeerId===room.hostPeerId && Array.isArray(patch.nearby) ?
            patch.nearby.slice(0,96).filter(p=>p && typeof p.id==='string' && [p.x,p.z,p.rot].every(Number.isFinite)) : undefined;
          const {equipment,nearby}=patch;
          entry.peer = { ...entry.peer, ...patch,
            equipment: equipment ?? entry.peer.equipment, nearby:undefined, peerId: currentPeerId, role: entry.peer.role,
            transport: entry.peer.transport, name:entry.peer.name, worldRevision:entry.peer.worldRevision };
          const moved=options.confirmedTrades ? {...entry.peer,equipment,nearby} : {...entry.peer,nearby};
          broadcastRoom(
            room,
            { type: 'peer:moved', peer: moved },
            currentPeerId,
          );
          return;
        }

        if (msg.type === 'event:start') {
          if (room.hostPeerId !== currentPeerId) return;
          const eventType = (msg.eventType as EventType) || room.eventType;
          room.eventType = eventType;
          room.activeEvent = true;
          room.eventWave = 1;
          room.bossMaxHp = eventType === 'kundun_boss' ? 2400 : 1400;
          room.bossHp = room.bossMaxHp;
          broadcastRoom(room, { type: 'room:state', room: serializeRoom(room,options.confirmedTrades) });
          return;
        }

        if (msg.type === 'event:damage_boss') {
          if (!room.activeEvent) return;
          const dmg = Math.max(10, Math.min(500, Number(msg.damage) || 50));
          room.bossHp = Math.max(0, room.bossHp - dmg);
          if (room.bossHp <= 0) {
            const rewardNames: Record<EventType, string> = {
              blood_castle: 'Entanale Sword',
              chaos_castle: 'Ancient Shield',
              kundun_boss: 'Astrol Staff',
              free_trade: "Wing of Spint",
            };
            const rewardId = `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
            const rewardItemName = rewardNames[room.eventType];
            const rewardEntry: SharedLedgerEntry = {
              id: `led-${Date.now()}`,
              sessionId: room.code,
              transportMode: room.transport,
              partnerName: room.hostName,
              role: 'guest',
              direction: 'event_reward',
              itemId: rewardId,
              itemName: rewardItemName,
              itemSnapshotJson: JSON.stringify({
                name: rewardItemName,
                enhanceLevel: 7,
                rarity: 'excellent',
              }),
              status: 'committed',
              createdAt: new Date().toISOString(),
            };
            room.sharedFeed.push(rewardEntry);
            room.eventWave += 1;
            room.activeEvent = false;
            broadcastRoom(room, {
              type: 'event:completed',
              room: serializeRoom(room,options.confirmedTrades),
              reward: {
                itemName: rewardItemName,
                zenBonus: 45000,
                blessBonus: 2,
                soulBonus: 2,
                eventType: room.eventType,
                wave: room.eventWave - 1,
              },
            });
          } else {
            broadcastRoom(room, {
              type: 'event:boss_hp',
              bossHp: room.bossHp,
              bossMaxHp: room.bossMaxHp,
              attackerName: String(msg.attackerName || 'Aliado'),
              damage: dmg,
            });
          }
          return;
        }

        if (msg.type === 'room:chat' && options.confirmedTrades) {
          const text=typeof msg.text==='string' ? msg.text.trim().slice(0,240) : '';
          const name=room.peers.get(currentPeerId)!.peer.name;
          if (text) broadcastRoom(room,{type:'room:chat',name,text});
          return;
        }

        if (options.confirmedTrades && msg.type.startsWith('invite-trade:')) {
          const id=msg.tradeId;
          if (!validTradeId(id)) return;
          const from=room.peers.get(currentPeerId)!;
          const deal=deals.get(id);
          if (msg.type==='invite-trade:offer' && typeof msg.targetPeerId==='string' &&
              msg.targetPeerId!==currentPeerId && validInviteAsset(msg)) {
            const other=room.peers.get(msg.targetPeerId);
            if (!other?.ws.isOpen() || (!deal && deals.size>=64)) return;
            if (deal && (deal.offer.fromPeerId!==currentPeerId || deal.offer.targetPeerId!==msg.targetPeerId)) return;
            const offer:InviteTransfer=deal?.offer ?? {tradeId:id,fromPeerId:currentPeerId,
              fromPeerName:from.peer.name,targetPeerId:msg.targetPeerId,...(msg.item ? {item:msg.item} : {zen:msg.zen!})};
            if (!deal) deals.set(id,{offer,phase:'offer'});
            const type=deal?.phase==='sent' ? 'invite-trade:deliver' : 'invite-trade:offer';
            say(other.ws,{type,offer});
          } else if (deal) {
            const {offer}=deal;
            const sender=room.peers.get(offer.fromPeerId), recipient=room.peers.get(offer.targetPeerId);
            if (msg.type==='invite-trade:accept' && currentPeerId===offer.targetPeerId && deal.phase==='offer' && sender?.ws.isOpen()) {
              deal.phase='accepted';say(sender.ws,{type:'invite-trade:accepted',offer});
            } else if (msg.type==='invite-trade:reject' && currentPeerId===offer.targetPeerId && deal.phase==='offer') {
              deals.delete(id);
              if (sender) say(sender.ws,{type:'invite-trade:rejected'});
            } else if (msg.type==='invite-trade:commit' && currentPeerId===offer.fromPeerId &&
                deal.phase==='accepted' && recipient?.ws.isOpen() && validInviteAsset(msg) &&
                (offer.item ? JSON.stringify(msg.item)===JSON.stringify(offer.item) : msg.zen===offer.zen)) {
              deal.phase='sent';
              deal.offer={...offer,...(msg.item ? {item:msg.item} : {zen:msg.zen!})} as InviteTransfer;
              say(recipient.ws,{type:'invite-trade:deliver',offer:deal.offer});
            } else if (msg.type==='invite-trade:saved' && currentPeerId===offer.targetPeerId && deal.phase==='sent') {
              deals.delete(id);
              if (sender) say(sender.ws,{type:'invite-trade:done',offer});
            }
          }
          return;
        }

        if (msg.type === 'trade:send_item') {
          const item = msg.item as MuItem;
          const targetPeerId = String(msg.targetPeerId || '');
          const fromPeer = room.peers.get(currentPeerId)?.peer;
          const targetEntry = room.peers.get(targetPeerId);
          if (options.confirmedTrades || !fromPeer || !targetEntry || !item?.id || targetPeerId === currentPeerId) return;
          if (!targetEntry.ws.isOpen()) {
            ws.send(JSON.stringify({ type:'room:error',message:'El invitado se desconectó. El ítem sigue en tu inventario.' }));
            return;
          }

          const key = `${currentPeerId}:${item.id}`;
          if (room.tradedItems.has(key)) return;
          const pending = [...room.pendingTrades.values()].find(offer => offer.sender === currentPeerId && offer.item.id === item.id);
          if (pending && pending.recipient !== targetPeerId) return;
          if (!pending && room.pendingTrades.size >= 64) {
            ws.send(JSON.stringify({ type:'room:error',message:'Hay demasiados intercambios pendientes.' }));
            return;
          }
          const entry: SharedLedgerEntry = pending?.entry ?? {
            id: `trd-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
            sessionId: room.code, transportMode: room.transport,
            partnerName: `${fromPeer.name} → ${targetEntry.peer.name}`, role:fromPeer.role,
            direction:'sent',itemId:item.id,itemName:`${item.name} +${item.enhanceLevel}`,
            itemSnapshotJson:JSON.stringify(item),status:'committed',createdAt:new Date().toISOString(),
          };
          const offer = pending ?? { sender:currentPeerId,recipient:targetPeerId,item,entry };
          room.pendingTrades.set(entry.id,offer);
          targetEntry.ws.send(JSON.stringify({
            type:'trade:received',tradeId:entry.id,fromPeerName:fromPeer.name,fromRole:fromPeer.role,
            transport:room.transport,sessionCode:room.code,item:offer.item,timestamp:entry.createdAt,
          }));
          return;
        }

        if (msg.type === 'trade:saved') {
          const tradeId = String(msg.tradeId ?? '');
          const offer = room.pendingTrades.get(tradeId);
          if (options.confirmedTrades || !offer || offer.recipient !== currentPeerId) return;
          const from = room.peers.get(offer.sender), to = room.peers.get(offer.recipient);
          if (!from || !to || !from.ws.isOpen()) return;
          room.pendingTrades.delete(tradeId);
          room.tradedItems.add(`${offer.sender}:${offer.item.id}`);
          room.sharedFeed.push(offer.entry);
          from.ws.send(JSON.stringify({
            type:'trade:confirmed',tradeId,toPeerName:to.peer.name,toRole:to.peer.role,
            transport:room.transport,sessionCode:room.code,item:offer.item,timestamp:offer.entry.createdAt,
          }));
          broadcastRoom(room, { type:'room:state',room:serializeRoom(room,options.confirmedTrades) });
          return;
        }

        if (msg.type === 'duel:challenge') {
          const challenge = msg.challenge as AsyncDuelChallenge;
          const fromPeer = room.peers.get(currentPeerId)?.peer;
          if (!challenge || !fromPeer) return;
          options.onChallenge?.(challenge);
          broadcastRoom(
            room,
            { type: 'duel:challenge', fromPeerName: fromPeer.name, challenge },
            currentPeerId,
          );
          return;
        }

        if (msg.type === 'duel:completed') {
          const record = msg.record as AsyncDuelRecord;
          if (!record) return;
          options.onDuel?.(record);
          broadcastRoom(room, { type: 'duel:completed', record }, currentPeerId);
          return;
        }

        if (msg.type === 'buff:share') {
          const fromPeer = room.peers.get(currentPeerId)?.peer;
          const effect = msg.effect as Record<string, unknown> | undefined;
          if (!fromPeer || !effect) return;
          broadcastRoom(
            room,
            { type: 'buff:shared', fromPeerName: fromPeer.name, effect },
            currentPeerId,
          );
          return;
        }

        if (msg.type === 'room:end') {
          for (const [id,{offer}] of deals) if (offer.fromPeerId===currentPeerId || offer.targetPeerId===currentPeerId) deals.delete(id);
          if (room.hostPeerId === currentPeerId) {
            const end = {
              type: 'room:ended',
              code: room.code,
              message:
                'El anfitrión cerró la invitación. Puedes seguir en tu partida local.',
            };
            broadcastRoom(room,end,currentPeerId);
            rooms.delete(room.code);
            say(ws,end);
          } else {
            room.peers.delete(currentPeerId);
            ws.send(JSON.stringify({type:"room:ended",message:"Has salido del grupo."}));
            broadcastRoom(room, { type: 'room:state', room: serializeRoom(room,options.confirmedTrades) });
          }
          currentRoomCode = null;
        }
      } catch (err) {
        console.error('Room message error:', err);
      }
    });

    ws.onClose(() => {
      if (!currentRoomCode || !currentPeerId) return;
      const room = rooms.get(currentRoomCode);
      if (!room || room.peers.get(currentPeerId)?.ws !== ws) return;
      room.peers.delete(currentPeerId);
      for (const [id,{offer}] of deals) if (offer.fromPeerId===currentPeerId || offer.targetPeerId===currentPeerId) deals.delete(id);
      if (room.peers.size === 0) {
        rooms.delete(currentRoomCode);
      } else {
        if (room.hostPeerId === currentPeerId) {
          broadcastRoom(room,{type:'room:ended',message:'El anfitrión se ha desconectado.'});
          rooms.delete(currentRoomCode); return;
        }
        broadcastRoom(room, { type: 'room:state', room: serializeRoom(room,options.confirmedTrades) });
      }
    });
  }
  return {
    attach,
    listRooms: () => [...rooms.values()].map(room => ({
      eventType: room.eventType,
      hostName: room.hostName,
      transport: room.transport,
      activeEvent: room.activeEvent,
      peerCount: room.peers.size,
    })),
  };
}
