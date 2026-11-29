import worldRules from '../../ADMIN/world-rules.json' with { type: 'json' };
import type { HeroClass, MapDef, MapId, MonsterSpawnDef, MuItem, NpcDef, ShopItemDef } from '../types/game';

const WORLD_SIZE_M = 3072;
const AREA_KM2 = 9.44;

const COMMON_MONSTERS: Record<string, MonsterSpawnDef[]> = {
  flaris: [
    { id: 'mob_flaris_aibatt', name: 'Aibatt', type: 'spider', level: 2, maxHp: 90, attack: 10, defense: 4, xpReward: 38, zenMin: 80, zenMax: 160, scale: 1.0, colorHex: '#4ade80' },
    { id: 'mob_flaris_mushpang', name: 'Mushpang', type: 'skeleton', level: 5, maxHp: 130, attack: 14, defense: 6, xpReward: 55, zenMin: 120, zenMax: 240, scale: 1.05, colorHex: '#fbbf24' },
    { id: 'mob_flaris_burudeng', name: 'Burudeng', type: 'bull', level: 8, maxHp: 175, attack: 18, defense: 8, xpReward: 74, zenMin: 160, zenMax: 320, scale: 1.15, colorHex: '#f87171' },
    {
      id: 'boss_flaris_giant',
      name: 'Giant Bang',
      type: 'boss',
      level: 18,
      maxHp: 980,
      attack: 42,
      defense: 18,
      xpReward: 420,
      zenMin: 1800,
      zenMax: 3200,
      scale: 1.85,
      colorHex: '#ef4444',
      isBoss: true,
      powers: [
        { id: 'p_slam', name: 'Aplastamiento Sísmico', damageMult: 1.5, colorHex: '#fb923c', effectDebuff: 'Aturdido' },
      ],
    },
  ],
  robledal: [
    { id: 'mob_rob_lawolf', name: 'Lawolf', type: 'bull', level: 20, maxHp: 310, attack: 32, defense: 14, xpReward: 135, zenMin: 260, zenMax: 520, scale: 1.15, colorHex: '#38bdf8' },
    { id: 'mob_rob_fefern', name: 'Fefern', type: 'lich', level: 26, maxHp: 420, attack: 42, defense: 18, xpReward: 185, zenMin: 340, zenMax: 680, scale: 1.2, colorHex: '#34d399' },
    { id: 'mob_rob_nyang', name: 'Nyangnyang', type: 'spider', level: 32, maxHp: 540, attack: 54, defense: 22, xpReward: 240, zenMin: 440, zenMax: 840, scale: 1.25, colorHex: '#a78bfa' },
    {
      id: 'boss_rob_clock',
      name: 'Guardián del Robledal',
      type: 'boss',
      level: 40,
      maxHp: 1950,
      attack: 88,
      defense: 36,
      xpReward: 950,
      zenMin: 3600,
      zenMax: 6500,
      scale: 2.0,
      colorHex: '#22c55e',
      isBoss: true,
      powers: [
        { id: 'p_vines', name: 'Raíces Oscuras', damageMult: 1.65, colorHex: '#4ade80', effectDebuff: 'Enraizado' },
      ],
    },
  ],
  puerto_bruma: [
    { id: 'mob_puerto_basque', name: 'Basque Corsario', type: 'skeleton', level: 42, maxHp: 740, attack: 68, defense: 28, xpReward: 340, zenMin: 560, zenMax: 1100, scale: 1.2, colorHex: '#60a5fa' },
    { id: 'mob_puerto_prank', name: 'Prankster Marino', type: 'yeti', level: 50, maxHp: 960, attack: 86, defense: 35, xpReward: 440, zenMin: 720, zenMax: 1350, scale: 1.3, colorHex: '#22d3ee' },
    { id: 'mob_puerto_crag', name: 'Gorgona de Bruma', type: 'gorgon', level: 58, maxHp: 1220, attack: 108, defense: 44, xpReward: 560, zenMin: 920, zenMax: 1680, scale: 1.35, colorHex: '#818cf8' },
    {
      id: 'boss_puerto_leviatan',
      name: 'Capitán Kraken',
      type: 'boss',
      level: 68,
      maxHp: 3800,
      attack: 145,
      defense: 58,
      xpReward: 1850,
      zenMin: 6500,
      zenMax: 11000,
      scale: 2.1,
      colorHex: '#38bdf8',
      isBoss: true,
      powers: [
        { id: 'p_wave', name: 'Marejada Abisal', damageMult: 1.75, colorHex: '#06b6d4', effectDebuff: 'Congelado' },
      ],
    },
  ],
  crater_ceniza: [
    {
      id: 'beast_overlord_khan',
      name: 'Beast Overlord Khan',
      type: 'boss',
      level: 80,
      maxHp: 12_000,
      attack: 210,
      defense: 95,
      evasionPct: 20,
      xpReward: 4_200,
      zenMin: 10_000,
      zenMax: 20_000,
      scale: 2.1,
      colorHex: '#f59e0b',
      isBoss: true,
    },
    { id: 'mob_cra_balrog', name: 'Kern de Ceniza', type: 'balrog', level: 70, maxHp: 1750, attack: 135, defense: 56, xpReward: 780, zenMin: 1200, zenMax: 2400, scale: 1.35, colorHex: '#fb923c' },
    { id: 'mob_cra_drake', name: 'Draco Ígneo', type: 'drake', level: 82, maxHp: 2350, attack: 170, defense: 72, xpReward: 1080, zenMin: 1650, zenMax: 3200, scale: 1.45, colorHex: '#ef4444' },
    { id: 'mob_cra_fenix', name: 'Centinela Volcánico', type: 'lich', level: 90, maxHp: 3000, attack: 210, defense: 88, xpReward: 1420, zenMin: 2100, zenMax: 4200, scale: 1.5, colorHex: '#f43f5e' },
    {
      id: 'boss_cra_kundun',
      name: 'Meteonyker del Cráter',
      type: 'boss',
      level: 99,
      maxHp: 7800,
      attack: 290,
      defense: 115,
      xpReward: 4800,
      zenMin: 12000,
      zenMax: 24000,
      scale: 2.3,
      colorHex: '#e11d48',
      isBoss: true,
      powers: [
        { id: 'p_inferno', name: 'Nova de Ceniza', damageMult: 1.9, colorHex: '#f43f5e', effectDebuff: 'Quemadura' },
        { id: 'p_meteor', name: 'Lluvia de Magma', damageMult: 1.6, colorHex: '#fb923c' },
      ],
    },
  ],
};

function makeNpcs(mapId: MapId, cx: number, cz: number): NpcDef[] {
  return [
    { id: `npc_${mapId}_potion`, name: 'Juria', title: 'Pociones & Buffs', role: 'potion', mapId, x: cx - 14, z: cz - 10, colorHex: '#4ade80' },
    { id: `npc_${mapId}_smith`, name: 'Boboku el Herrero', title: 'Armas & Armaduras', role: 'blacksmith', mapId, x: cx + 14, z: cz - 10, colorHex: '#fb923c' },
    { id: `npc_${mapId}_magic`, name: 'Marche la Maga', title: 'Báculos, Alas & Joyas', role: 'magic', mapId, x: cx - 12, z: cz + 14, colorHex: '#60a5fa' },
    { id: `npc_${mapId}_goblin`, name: 'Artesano de Flaris', title: 'Forja de alas', role: 'chaos_goblin', mapId, x: cx + 12, z: cz + 14, colorHex: '#f43f5e' },
  ];
}

export const MU_MAPS: MapDef[] = [
  {
    id: 'flaris',
    name: 'Flaris (Capital Madrigal)',
    subtitle: 'Ciudad original de Madrigal · Plaza segura (1000m), herreros y praderas iniciales',
    minLevel: 1,
    maxLevel: 27,
    warpZen: 0,
    areaKm2: AREA_KM2,
    worldSize: WORLD_SIZE_M,
    cityRadius: 90,
    spawn: { x: 1336, z: 1281 },
    skyColor: '#1e3554',
    groundTint: '#4d7c4a',
    npcs: makeNpcs('flaris', 1336, 1281),
    monsters: COMMON_MONSTERS.flaris,
  },
  {
    id: 'robledal',
    name: 'Villa del Robledal',
    subtitle: 'Bosques encantados del suroeste · Bestias salvajes y reliquias',
    minLevel: 28,
    maxLevel: 48,
    warpZen: 2500,
    areaKm2: AREA_KM2,
    worldSize: WORLD_SIZE_M,
    cityRadius: 500,
    spawn: { x: 520, z: 2440 },
    skyColor: '#1a3630',
    groundTint: '#3f6d48',
    npcs: makeNpcs('robledal', 520, 2440),
    monsters: COMMON_MONSTERS.robledal,
  },
  {
    id: 'puerto_bruma',
    name: 'Puerto de Bruma',
    subtitle: 'Costa brumosa del sureste · Piratas, gorgonas y mazmorra naval',
    minLevel: 49,
    maxLevel: 76,
    warpZen: 6000,
    areaKm2: AREA_KM2,
    worldSize: WORLD_SIZE_M,
    cityRadius: 250,
    spawn: { x: 2300, z: 2390 },
    skyColor: '#1a2d48',
    groundTint: '#3b6472',
    npcs: makeNpcs('puerto_bruma', 2300, 2390),
    monsters: COMMON_MONSTERS.puerto_bruma,
  },
  {
    id: 'crater_ceniza',
    name: 'Cráter de Ceniza',
    subtitle: 'Volcán activo al noreste · Kern, Meteonyker y lava viva',
    minLevel: 77,
    maxLevel: 99,
    warpZen: 12000,
    areaKm2: AREA_KM2,
    worldSize: WORLD_SIZE_M,
    cityRadius: 100,
    spawn: { x: 2540, z: 490 },
    skyColor: '#2a161b',
    groundTint: '#5c3330',
    npcs: makeNpcs('crater_ceniza', 2540, 490),
    monsters: COMMON_MONSTERS.crater_ceniza,
  },
];

for (const map of MU_MAPS) {
  const key = map.id === 'puerto_bruma' ? 'puerto' : map.id === 'crater_ceniza' ? 'ceniza' : map.id;
  const rules = worldRules.maps[key as keyof typeof worldRules.maps];
  if (!rules) continue;
  map.spawn = rules.spawn;
  map.minLevel = rules.minLevel;
  map.maxLevel = rules.maxLevel;
  map.warpZen = rules.warpZen;
  map.cityRadius = Math.max(1, Math.min(500, rules.cityRadius));
}

export function getMapById(id: string | undefined | null): MapDef {
  const legacy: Record<string, string> = { lorencia: 'flaris', noria: 'robledal', devias: 'puerto_bruma', atlans: 'puerto_bruma', losttower: 'crater_ceniza', icarus: 'crater_ceniza' };
  return MU_MAPS.find(m => m.id === (legacy[id || ''] || id)) || MU_MAPS[0];
}

export function displayItemName(name: string): string {
  return name.replace(/ \(Flyff\)/g, '').replace(/ \(Flyff Evo /g, ' (Evo ');
}

export const MU_SHOP_CATALOG: ShopItemDef[] = [
  {
    id: 'shop_wing_feather',
    name: 'Alas Pluma de Flaris',
    slot: 'wings',
    category: 'wings',
    setName: 'Alas Madrigal',
    rarity: 'excellent',
    enhanceLevel: 5,
    minDmg: 10,
    maxDmg: 18,
    defense: 24,
    magicPower: 16,
    luck: true,
    excellentOpt: 'Velocidad de Vuelo +12%',
    zenCost: 4200,
    vendorRoles: ['magic', 'potion', 'chaos_goblin'],
  },
  {
    id: 'shop_pet_angel',
    name: 'Baby Aibatt',
    slot: 'pet',
    category: 'pet',
    setName: 'Mascotas de Flaris',
    rarity: 'excellent',
    enhanceLevel: 5,
    minDmg: 8,
    maxDmg: 14,
    defense: 22,
    magicPower: 14,
    luck: true,
    excellentOpt: 'Protección: defensa +12%',
    zenCost: 3900,
    vendorRoles: ['potion', 'chaos_goblin'],
  },
];

export interface ChaosWingRecipe {
  tier: 1 | 2 | 3 | 4;
  title: string;
  blessCost: number;
  soulCost: number;
  chaosCost: number;
  zenCost: number;
  enhanceLevel: number;
  minDmg: number;
  maxDmg: number;
  defense: number;
  magicPower: number;
  excellentOpt: string;
  scaleLabel: string;
  wingNames: Record<HeroClass, string>;
}

export const MU_CHAOS_WINGS_RECIPES: ChaosWingRecipe[] = [
  {
    tier: 1,
    title: 'Forja de Alas Evo Lv.1 (Base Flaris)',
    blessCost: 1,
    soulCost: 1,
    chaosCost: 1,
    zenCost: 3500,
    enhanceLevel: 5,
    minDmg: 12,
    maxDmg: 20,
    defense: 26,
    magicPower: 18,
    excellentOpt: 'Vuelo +1m / Absorbe +14% Daño',
    scaleLabel: 'Tamaño Base 1.0x',
    wingNames: {DK: 'Wing of Spint', DW: 'Wing of Spint', ELF: 'Wing of Spint', DL: 'Wing of Spint', MG: 'Wing of Spint'},
  },
  {
    tier: 2,
    title: 'Forja de Alas Evo Lv.2 (2x Envergadura)',
    blessCost: 2,
    soulCost: 2,
    chaosCost: 1,
    zenCost: 8000,
    enhanceLevel: 9,
    minDmg: 22,
    maxDmg: 36,
    defense: 48,
    magicPower: 32,
    excellentOpt: 'Absorbe +24% Daño / Crítico +6%',
    scaleLabel: 'Tamaño 2.0x (Doble Evo 1)',
    wingNames: {DK: 'Wing of Storm', DW: 'Wing of Storm', ELF: 'Wing of Storm', DL: 'Wing of Storm', MG: 'Wing of Storm'},
  },
  {
    tier: 3,
    title: 'Forja Suprema Alas Evo Lv.3 (3x Evo 2)',
    blessCost: 4,
    soulCost: 4,
    chaosCost: 2,
    zenCost: 18000,
    enhanceLevel: 11,
    minDmg: 38,
    maxDmg: 58,
    defense: 82,
    magicPower: 54,
    excellentOpt: 'Ignora Defensa +5% / Absorbe +36%',
    scaleLabel: 'Tamaño 6.0x (3x Evo 2)',
    wingNames: {DK: 'Wing of Vortex', DW: 'Wing of Vortex', ELF: 'Wing of Vortex', DL: 'Wing of Vortex', MG: 'Wing of Vortex'},
  },
  {
    tier: 4,
    title: 'Forja Legendaria Alas Evo Lv.4 (Suprema > Evo 3)',
    blessCost: 6,
    soulCost: 6,
    chaosCost: 3,
    zenCost: 32000,
    enhanceLevel: 15,
    minDmg: 60,
    maxDmg: 92,
    defense: 124,
    magicPower: 86,
    excellentOpt: 'Ignora Defensa +10% / Absorbe +48% / Aura Real',
    scaleLabel: 'Tamaño 7.5x (> Evo 3)',
    wingNames: {DK: 'Wing of Doom', DW: 'Wing of Doom', ELF: 'Wing of Doom', DL: 'Wing of Doom', MG: 'Wing of Doom'},
  },
];

export function getItemVisualSpec(item: MuItem): {
  labelColor: string;
  glowColor: string;
} {
  if (item.rarity === 'ancient') {
    return { labelColor: '#38bdf8', glowColor: '#0284c7' };
  }
  if (item.rarity === 'excellent') {
    return { labelColor: '#4ade80', glowColor: '#16a34a' };
  }
  if (item.enhanceLevel >= 11) {
    return { labelColor: '#fbbf24', glowColor: '#d97706' };
  }
  if (item.enhanceLevel >= 7) {
    return { labelColor: '#f8fafc', glowColor: '#64748b' };
  }
  return { labelColor: '#cbd5e1', glowColor: '#475569' };
}
