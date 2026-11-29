import type { MuItem } from '../types/game';
export const isPetFood = (item: Pick<MuItem,'name'>) => item.name === 'Comida para mascotas';
export const isBeltSupply = (item: Pick<MuItem,'name'|'recovery'>) => !!item.recovery || isPetFood(item);
