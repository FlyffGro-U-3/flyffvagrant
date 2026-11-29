import skills from '../../data/finalJobSkills.json' with {type:'json'};
import type { HeroClass } from '../../types/game';
export const RECIPES = Object.fromEntries(Object.entries(skills).map(([cls,rows]) =>
  [cls,rows.map(s=>[s.effect,s.sound])])) as Record<HeroClass,[string,string][]>;
