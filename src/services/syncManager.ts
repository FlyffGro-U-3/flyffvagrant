import { PeerRoom } from './peerRoom';
import type { InviteOffer, InviteTransfer } from './inviteTrade';
import type {
  AsyncDuelChallenge,
  AsyncDuelRecord,
  EventType,
  MuItem,
  RoomPeer,
  RoomState,
  TransportMode,
} from '../types/game';

export interface TradeTransferPayload {
  tradeId: string;
  fromPeerName: string;
  fromRole: 'host' | 'guest';
  toPeerName: string;
  toRole: 'host' | 'guest';
  transport: TransportMode;
  sessionCode: string;
  item: MuItem;
  timestamp: string;
}

export interface EventRewardPayload {
  itemName: string;
  zenBonus: number;
  blessBonus: number;
  soulBonus: number;
  eventType: EventType;
  wave: number;
}

export interface LocalSyncCallbacks {
  onConnectionChange?: (connected: boolean) => void;
  onRoomState?: (room: RoomState) => void;
  onMobState?: (id:string,hp:number,mapId:string,reward:boolean)=>void;
  lookupMob?:(peer:RoomPeer,id:string)=>{hp:number;maxHp:number;respawnMs:number}|null;
  onPeerMoved?: (peer: RoomPeer) => void;
  onBossHp?: (bossHp: number, bossMaxHp: number) => void;
  onEventCompleted?: (room: RoomState, reward: EventRewardPayload) => void;
  onTradeReceived?: (payload: TradeTransferPayload) => void;
  onTradeConfirmed?: (payload: TradeTransferPayload) => void;
  onDuelChallenge?: (payload: { fromPeerName: string; challenge: AsyncDuelChallenge }) => void;
  onDuelCompleted?: (payload: { record: AsyncDuelRecord }) => void;
  onRoomEnded?: (message: string) => void;
  onError?: (message: string) => void;
  onStatus?: (message: string) => void;
  onChat?: (name:string,text:string)=>void;
  onInviteTrade?: (phase:'offer'|'accepted'|'deliver'|'done',offer:InviteTransfer)=>void;

}

export class LocalSyncManager {
  public peerId = '';
  private transport: PeerRoom | null = null;
  private connected=false;

  constructor(private callbacks:LocalSyncCallbacks) {}

  private close(message?:string) {
    const transport=this.transport;
    this.transport=null;
    this.connected=false;
    transport?.close(Boolean(message));
    this.callbacks.onConnectionChange?.(false);
    if (message) this.callbacks.onRoomEnded?.(message);
  }

  private handleMessage(raw: string): void {
    try {
      const msg = JSON.parse(raw) as { type: string; [key: string]: unknown };
      if (msg.type === 'room:state' && msg.room) {
        this.connected=true;
        this.callbacks.onConnectionChange?.(true);
        this.callbacks.onRoomState?.(msg.room as RoomState);
      } else if (msg.type === 'mob:state') {
        this.callbacks.onMobState?.(String(msg.id),Number(msg.hp),String(msg.mapId),msg.reward!==false);
      } else if (msg.type === 'peer:moved' && msg.peer) {
        this.callbacks.onPeerMoved?.(msg.peer as RoomPeer);
      } else if (msg.type === 'event:boss_hp') {
        this.callbacks.onBossHp?.(Number(msg.bossHp) || 0, Number(msg.bossMaxHp) || 1);
      } else if (msg.type === 'event:completed' && msg.room && msg.reward) {
        this.callbacks.onEventCompleted?.(msg.room as RoomState, msg.reward as EventRewardPayload);
      } else if (msg.type === 'trade:received') {
        this.callbacks.onTradeReceived?.(msg as unknown as TradeTransferPayload);
      } else if (msg.type === 'trade:confirmed') {
        this.callbacks.onTradeConfirmed?.(msg as unknown as TradeTransferPayload);
      } else if (msg.type === 'duel:challenge' && msg.challenge) {
        this.callbacks.onDuelChallenge?.({
          fromPeerName: String(msg.fromPeerName || 'Rival'),
          challenge: msg.challenge as AsyncDuelChallenge,
        });
      } else if (msg.type === 'duel:completed' && msg.record) {
        this.callbacks.onDuelCompleted?.({ record: msg.record as AsyncDuelRecord });
      } else if (msg.type === 'room:ended') {
        this.close(String(msg.message || 'Sala finalizada.'));
      } else if (msg.type === 'room:error') {
        this.callbacks.onError?.(String(msg.message || 'Error en la sala.'));
        if (!this.connected) this.close();
      } else if (msg.type==='room:chat') {
        this.callbacks.onChat?.(String(msg.name),String(msg.text));
      } else if (msg.type==='invite-trade:rejected') {
        this.callbacks.onStatus?.('La otra persona rechazó la propuesta.');
      } else if (msg.type.startsWith('invite-trade:') && msg.offer) {
        const phase=msg.type.slice('invite-trade:'.length);
        if (phase==='offer'||phase==='accepted'||phase==='deliver'||phase==='done')
          this.callbacks.onInviteTrade?.(phase,msg.offer as InviteTransfer);
      }
    } catch {
      // ignore malformed messages
    }
  }

  private send(payload: {type:string;[key:string]:unknown}): void { this.transport?.send(payload); }

  private start(peer:RoomPeer) {
    this.peerId=peer.peerId;
    const manager=this.transport=new PeerRoom(raw=>{if(this.transport===manager)this.handleMessage(raw);},
      message=>{if(this.transport===manager)this.close(message);},this.callbacks.lookupMob);
    return manager;
  }

  private async connect(peer:RoomPeer, code?:string, offline=false,listed=false) {
    if (this.transport) return;
    const manager=this.start(peer);
    this.callbacks.onStatus?.(code?'Conectando con el anfitrión…':'Creando servidor en tu dispositivo…');
    try {
      if (code) await manager.join(code,{type:'room:join',peer,code});
      else await manager.create({type:'room:create',peer,eventType:'free_trade'},offline,listed);
      if (this.transport!==manager) return;
      if (!code) this.callbacks.onStatus?.('Comparte el código o el enlace.');
      else if(!this.connected) {
        this.callbacks.onStatus?.('Esperando confirmación del anfitrión…');
        setTimeout(()=>{
          if(this.transport===manager && !this.connected) {
            this.close();this.callbacks.onError?.('El anfitrión no aceptó la conexión. Vuelve a intentarlo.');
          }
        },6500);
      }
    } catch(e) {
      if(this.transport!==manager)return;
      this.close();
      this.callbacks.onError?.(e instanceof Error ? e.message : 'No se pudo abrir la invitación.');
    }
  }

  public createRoom(peer:RoomPeer,offline=false,listed=false) { return this.connect(peer,undefined,offline,listed); }
  public async manualOffer(code:string,peer:RoomPeer) {
    if(this.transport) throw Error('Cierra la conexión anterior primero.');
    const manager=this.start(peer);
    try {return await manager.prepareManual(code,{type:'room:join',peer,code});}
    catch(e) {if(this.transport===manager)this.close();throw e;}
  }
  public manualAnswer(input:string) {
    if(!this.transport) throw Error('Crea primero tu sala sin Internet.');
    return this.transport.answerManual(input);
  }
  public async manualConnect(input:string) {
    if(!this.transport) throw Error('Genera primero tus datos de conexión.');
    return this.transport.completeManual(input);
  }
  public joinRoom(code:string,peer:RoomPeer) { return this.connect(peer,code); }
  public chat(text:string) { this.send({type:'room:chat',text}); }
  public inviteTrade(phase:'offer'|'accept'|'reject'|'commit'|'saved', message:Partial<InviteOffer>) {
    this.send({...message,type:'invite-trade:'+phase});
  }

  public hitMob(id:string, damage:number,maxHp:number) { this.send({type:"mob:hit",id,damage,maxHp}); }

  public sendPeerUpdate(patch: Partial<RoomPeer>): void {
    this.send({ type: 'peer:update', patch });
  }

  public startEvent(eventType: EventType): void {
    this.send({ type: 'event:start', eventType });
  }

  public damageBoss(damage: number, attackerName: string): void {
    this.send({ type: 'event:damage_boss', damage, attackerName });
  }

  public acknowledgeTrade(tradeId: string): void {
    this.send({ type: 'trade:saved', tradeId });
  }

  public sendTradeItem(targetPeerId: string, item: MuItem): void {
    this.send({ type: 'trade:send_item', targetPeerId, item });
  }

  public sendDuelChallenge(challenge: AsyncDuelChallenge): void {
    this.send({ type: 'duel:challenge', challenge });
  }

  public sendDuelCompleted(record: AsyncDuelRecord): void {
    this.send({ type: 'duel:completed', record });
  }

  public endRoom(): void {
    if (this.connected) this.send({ type: 'room:end' });
    // Clear the local state even if the link was already lost.
    if (this.transport) this.close('Invitación cerrada. Tu partida sigue en este dispositivo.');
  }

  public disconnect(): void { this.close(); }
}
