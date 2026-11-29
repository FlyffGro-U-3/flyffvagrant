import type { MuItem } from '../types/game';

export type InviteAsset = { item: MuItem; zen?:never } | { item?:never; zen:number };
export type InviteOffer = InviteAsset & { tradeId:string; targetPeerId:string };
export type InviteTransfer = InviteOffer & { fromPeerId:string; fromPeerName:string };
export const validTradeId = (value:unknown): value is string =>
  typeof value==='string' && /^[a-f0-9-]{36}$/.test(value);
export function validInviteAsset(a:unknown): a is InviteAsset {
  if (!a || typeof a!=='object') return false;
  const {item,zen}=a as InviteAsset;
  if (!item) return Number.isSafeInteger(zen) && (zen ?? 0)>0 && (zen ?? 0)<=1e12;
  return zen===undefined && typeof item.id==='string' && item.id.length<=256 &&
    typeof item.name==='string' && item.name.length<=160 && typeof item.setName==='string' &&
    ['weapon','shield','wings','helm','armor','pants','gloves','boots','ring1','ring2','pendant','pet','consumable'].includes(item.slot) &&
    Number.isInteger(item.enhanceLevel) && item.enhanceLevel>=0 && item.enhanceLevel<=15 &&
    !item.isEquipped && [item.minDmg,item.maxDmg,item.defense,item.magicPower].every(n=>Number.isFinite(n)&&n>=0&&n<=100000) &&
    Number.isSafeInteger(item.quantity ?? 1) && (item.quantity ?? 1)>0 && (item.quantity ?? 1)<=1e7;
}
export const assetName = (a:InviteAsset) => a.item ? a.item.name + (a.item.quantity ? ' ×'+a.item.quantity : ' +'+a.item.enhanceLevel) : a.zen.toLocaleString()+' Zen';
