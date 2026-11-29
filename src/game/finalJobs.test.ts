import test from 'node:test';
import assert from 'node:assert/strict';
import { TEN_CHARACTER_TABLES } from './combatAndProgression';
import { getDefaultComboConfig } from '../data/muSkillsAndClasses';
import type { HeroClass } from '../types/game';

test('all 10 character variants exist, each has 12 unique skills + 5-skill combo, and are competitively balanced', () => {
  assert.equal(TEN_CHARACTER_TABLES.length, 10);
  const scores = TEN_CHARACTER_TABLES.map((t) => t.competitivePowerScore);
  const minScore = Math.min(...scores);
  const maxScore = Math.max(...scores);
  assert.ok(maxScore - minScore <= 10, `Spread too large: ${minScore}..${maxScore}`);
  for (const profile of TEN_CHARACTER_TABLES) {
    assert.equal(profile.skills.length, 12);
    const uniqueSkillIds = new Set(profile.skills.map((s) => s.skillId));
    assert.equal(uniqueSkillIds.size, 12);
    assert.ok(profile.basicAttackName.length > 3);
    assert.ok(profile.weapons.length >= 3);
    assert.ok(profile.armorPieces.armor && profile.armorPieces.boots && profile.armorPieces.shield);
    assert.ok(profile.jewelry.pendant && profile.jewelry.ring1 && profile.jewelry.ring2 && profile.jewelry.pet);
  }
  for (const cls of ['DK', 'DW', 'ELF', 'DL', 'MG'] as HeroClass[]) {
    const combo = getDefaultComboConfig(cls);
    assert.equal(combo.comboSkillIds.length, 5);
    assert.equal(new Set(combo.comboSkillIds).size, 5);
  }
});
