// Guests use the host's wall clock for deterministic world event windows.
let offsetMs=0;
export function setInviteClock(hostTime?:number) {
  offsetMs=typeof hostTime==='number' && Number.isFinite(hostTime)
    ? Math.max(-43_200_000,Math.min(43_200_000,hostTime-Date.now())) : 0;
}
export const inviteNow=()=>Date.now()+offsetMs;
