import { useState } from 'react';
import { publicRooms } from '../services/peerRoom';
import { X } from 'lucide-react';
import type { MuItem, RoomState } from '../types/game';
import { assetName, type InviteTransfer, type InviteOffer } from '../services/inviteTrade';

interface Props {
  open:boolean; items:MuItem[]; localPeerId:string; roomState:RoomState|null; statusMessage:string|null;
  offers:InviteTransfer[]; pending:InviteOffer[]; messages:{name:string;text:string}[];
  onClose:()=>void; onCreateRoom:(offline:boolean,listed:boolean)=>Promise<void>; onJoinRoom:(code:string)=>Promise<void>;
  onOffer:(code:string)=>Promise<string>; onAnswer:(offer:string)=>Promise<string>; onConnect:(answer:string)=>Promise<void>;
  onTrade:(peerId:string,item?:MuItem,zen?:number)=>void; onRetry:(offer:InviteOffer)=>void;
  onDecide:(offer:InviteTransfer,accept:boolean)=>void; onChat:(text:string)=>void; onEndRoom:()=>void;
}

export function SyncLinkDrawer(props:Props) {
  const {open,items,roomState,localPeerId,statusMessage,onClose,onCreateRoom,onJoinRoom,onEndRoom}=props;
  const [code,setCode]=useState(()=>new URLSearchParams(location.search).get('sala')?.replace(/\D/g,'').slice(0,24) ?? '');
  const [itemId,setItemId]=useState(''), [zen,setZen]=useState(''), [target,setTarget]=useState(''),[chat,setChat]=useState('');
  const [offline,setOffline]=useState(false), [signalIn,setSignalIn]=useState(''),[signalOut,setSignalOut]=useState('');
  const [listed,setListed]=useState(false), [rooms,setRooms]=useState<string[]|null>(null);
  const [manualError,setManualError]=useState('');
  const [copied,setCopied]=useState(''), [busy,setBusy]=useState(false);
  if(!open) return null;
  const bag=items.filter(i=>!i.isEquipped), item=bag.find(i=>i.id===itemId);
  const players=roomState?.peers.filter(p=>p.peerId!==localPeerId) ?? [];
  const liveTarget=players.some(p=>p.peerId===target) ? target : players[0]?.peerId;
  const fields='block w-full rounded bg-stone-800 p-2';
  const submit=async (action:()=>Promise<void>)=>{
    setBusy(true);setManualError('');
    try{await action();}catch(e){setManualError(e instanceof Error?e.message:'No se pudo conectar.');}finally{setBusy(false);}
  };
  const end=()=>{onEndRoom();setSignalIn('');setSignalOut('');setCopied('');};
  const connect=(event:React.FormEvent)=>{
    event.preventDefault();
    if(code.length!==24)return;
    void submit(async()=>{if(offline)setSignalOut(await props.onOffer(code));else await onJoinRoom(code);});
  };
  const copy=async(value:string)=>{
    try {await navigator.clipboard.writeText(value);setCopied('Copiado.');}
    catch {setCopied('Selecciona el código para copiarlo manualmente.');}
  };
  const shareSignal=async(text:string)=>{
    try {
      if (navigator.share) await navigator.share({title:'Flyff · conexión Wi-Fi',text});
      else await copy(text);
    } catch(e) { if (!(e instanceof DOMException && e.name==='AbortError')) await copy(text); }
  };
  const url=new URL(location.origin+location.pathname);
  if(roomState)url.searchParams.set('sala',roomState.code);
  return <div className="fixed inset-0 z-40 grid place-items-center bg-black/60 p-4">
    <section role="dialog" aria-label="Invitar" className="w-full max-w-md max-h-[90dvh] overflow-auto space-y-4 rounded-xl border border-amber-700 bg-stone-900 p-5 text-stone-100">
      <header className="flex justify-between"><h2 className="font-bold text-amber-200">INVITAR</h2><button aria-label="Cerrar" onClick={onClose}><X/></button></header>
      {!roomState ? <>
        <p>Tu dispositivo aloja la partida para hasta 31 invitados. Déjala abierta mientras juegan.</p>
        <label className="block"><input type="checkbox" checked={offline} disabled={busy||!!signalOut} onChange={e=>setOffline(e.target.checked)} /> Sin Internet (misma red)</label>
        <button disabled={busy||!!signalOut} className="realm-button p-2" onClick={()=>void submit(()=>onCreateRoom(offline,!offline && listed))}>Crear servidor (OFF)</button>
        {!offline && <div className="space-y-2">
          <label className="block"><input type="checkbox" checked={listed} onChange={e=>setListed(e.target.checked)}/> Mostrar mi sala al público (cualquiera puede entrar)</label>
          <button disabled={busy} onClick={()=>void submit(async()=>setRooms(await publicRooms()))}>Buscar salas públicas</button>
          {rooms?.length===0 && <p>No hay salas públicas activas.</p>}
          {rooms?.map(c=><button key={c} className="block" disabled={busy} onClick={()=>void submit(()=>onJoinRoom(c))}>Entrar · {c}</button>)}
        </div>}
        {offline && <p>1. Conéctense a la misma Wi-Fi. 2. Genera y envía tu solicitud. 3. Pega la respuesta del anfitrión. Puedes pasar el texto por Bluetooth; el juego usa Wi-Fi.</p>}
        <form onSubmit={connect} className="space-y-2">
          <label className="block">Código de servidor (24 dígitos)<input className={fields} inputMode="numeric" maxLength={24} disabled={busy||!!signalOut} value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,''))}/></label>
          <button className="realm-button p-2 disabled:opacity-40" disabled={busy||!!signalOut||code.length!==24}>{offline?'Generar solicitud sin Internet':'Unirse con código'}</button>
          {(busy||!!signalOut) && <button type="button" className="ml-3" onClick={end}>Cancelar conexión</button>}
        </form>
        {offline && signalOut && <div className="space-y-2">
          <p>Comparte estos datos con el anfitrión y espera su respuesta. Ambos deben usar la misma red Wi-Fi.</p>
          <textarea readOnly aria-label="Solicitud del invitado" className={fields} value={signalOut}/>
          <button className="realm-button px-2" onClick={()=>void copy(signalOut)}>Copiar solicitud</button> <button onClick={()=>void shareSignal(signalOut)}>Compartir solicitud</button>
          <label className="block">Respuesta del anfitrión<textarea className={fields} maxLength={64000} value={signalIn} onChange={e=>setSignalIn(e.target.value)}/></label>
          <button disabled={busy||!signalIn.trim()} className="realm-button px-2" onClick={()=>void submit(()=>props.onConnect(signalIn))}>Conectar sin Internet</button>
        </div>}
      </> : <>
        <p>{roomState.hostName} · {roomState.peers.length}/32 {players.length>0 && '· EXP ×2'}</p>
        <code className="block break-all select-all text-lg text-amber-200">{roomState.code}</code>
        <div className="flex flex-wrap gap-2">
          <button className="realm-button px-2" onClick={()=>void copy(roomState.code)}>Copiar código</button>
          <button className="realm-button px-2" onClick={()=>void copy(url.href)}>Copiar enlace</button>
          <button className="realm-button px-2" onClick={end}>{roomState.hostPeerId===localPeerId?'Apagar servidor (ON)':'Salir del grupo'}</button>
        </div>
        {roomState.manual && roomState.hostPeerId===localPeerId && <div className="space-y-2">
          <p>Envía el código. Pega la solicitud de cada invitado y compártele su propia respuesta.</p>
          <label className="block">Solicitud del invitado<textarea className={fields} maxLength={64000} value={signalIn} onChange={e=>{setSignalIn(e.target.value);setSignalOut('');}}/></label>
          <button disabled={busy||!signalIn.trim()||!!signalOut} className="realm-button px-2" onClick={()=>void submit(async()=>setSignalOut(await props.onAnswer(signalIn)))}>Generar respuesta</button>
          {signalOut && <><textarea readOnly aria-label="Respuesta para el invitado" className={fields} value={signalOut}/><button className="realm-button px-2" onClick={()=>void copy(signalOut)}>Copiar respuesta</button> <button onClick={()=>void shareSignal(signalOut)}>Compartir respuesta</button></>}
        </div>}
        {players.length>0 && <>
          <form className="space-y-2 border-t border-amber-800 py-2" onSubmit={e=>{e.preventDefault();if(liveTarget) props.onTrade(liveTarget,item,item?undefined:Number(zen));}}>
            <label className="block">Invitado<select className={fields} value={liveTarget} onChange={e=>setTarget(e.target.value)}>
              {players.map(p=><option key={p.peerId} value={p.peerId}>{p.name}</option>)}
            </select></label>
            <label className="block">Objeto o Zen<select className={fields} value={item?.id||''} onChange={e=>setItemId(e.target.value)}>
              <option value="">Zen</option>{bag.map(i=><option key={i.id} value={i.id}>{assetName({item:i})}</option>)}
            </select></label>
            {!item && <label className="block">Cantidad de Zen<input className={fields} type="number" min="1" max="1000000000000" value={zen} onChange={e=>setZen(e.target.value)} required/></label>}
            <button className="realm-button px-2">Proponer transferencia</button>
          </form>
          <ul className="space-y-2">{props.offers.map(o=><li key={o.tradeId} className="border border-amber-800 rounded p-2">
            <p>{o.fromPeerName} ofrece {assetName(o)}</p>
            <button className="realm-button px-2" onClick={()=>props.onDecide(o,true)}>Aceptar</button>{' '}
            <button onClick={()=>props.onDecide(o,false)}>Rechazar</button>
          </li>)}</ul>
          <form className="space-y-2 border-t border-amber-800 py-2" onSubmit={e=>{e.preventDefault();if(chat.trim()){props.onChat(chat);setChat('');}}}>
            <ol className="max-h-28 overflow-auto" aria-live="polite">{props.messages.map((m,i)=><li key={i}><strong>{m.name}</strong>: {m.text}</li>)}</ol>
            <label className="block">Chat de sala<input className={fields} maxLength={240} value={chat} onChange={e=>setChat(e.target.value)}/></label>
            <button className="realm-button px-2" disabled={!chat.trim()}>Enviar mensaje</button>
          </form>
        </>}
      </>}
      {props.pending.length>0 && <section className="space-y-2 border-t border-amber-800 pt-3"><h3>Transferencias pendientes de recibo</h3>
        <p>Los bienes quedan apartados hasta que el destinatario confirma el guardado. Si se perdió la conexión, vuelvan a entrar y reintenta.</p>
        {props.pending.map(o=><div key={o.tradeId}>{assetName(o)}{' '}
          <button className="realm-button px-2 disabled:opacity-40" disabled={!players.some(p=>p.peerId===o.targetPeerId)} onClick={()=>props.onRetry(o)}>Reintentar</button>
        </div>)}</section>}
      {copied && <p role="status">{copied}</p>}
      {manualError && <p role="alert">{manualError}</p>}
      {statusMessage && <p role="status">{statusMessage}</p>}
    </section>
  </div>;
}
