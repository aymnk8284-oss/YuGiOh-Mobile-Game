import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { validateFusionSummon, validateSynchroSummon, validateXyzSummon, validateLinkSummon, validatePendulumSummon, validateRitualSummon, type SummonCard, type MaterialSelection } from './advancedSummonValidation.ts';

const monster = (id: string, level: number, extra: Partial<SummonCard> = {}): SummonCard => ({ id, name: id, kind: 'monster', level, ...extra });
const mat = (card: SummonCard, source: MaterialSelection['source'] = 'field', extra: Partial<MaterialSelection> = {}): MaterialSelection => ({ card, source, faceUp: true, ...extra });

describe('advanced summon validators (structured requirements only)', () => {
  it('validates Fusion material count and rejects unsupported sources', () => {
    const target = monster('Fusion Boss', 8, { summonRequirement: { kind: 'fusion', minMaterials: 2 } });
    assert.equal(validateFusionSummon(target, [mat(monster('A', 4)), mat(monster('B', 4))]).ok, true);
    assert.equal(validateFusionSummon(target, [mat(monster('A', 4), 'graveyard'), mat(monster('B', 4))]).ok, false);
  });
  it('requires a Tuner and exact Synchro level total', () => {
    const target = monster('Synchro', 8, { summonRequirement: { kind: 'synchro', minMaterials: 2, requiredTuner: true } });
    assert.equal(validateSynchroSummon(target, [mat(monster('Tuner', 3, { isTuner: true })), mat(monster('Non-Tuner', 5))]).ok, true);
    assert.equal(validateSynchroSummon(target, [mat(monster('No tuner', 3)), mat(monster('Other', 5))]).ok, false);
  });
  it('requires same-level face-up field materials for Xyz', () => {
    const target = monster('Xyz', 0, { rank: 4, summonRequirement: { kind: 'xyz', minMaterials: 2, allowedRank: 4 } });
    assert.equal(validateXyzSummon(target, [mat(monster('A', 4)), mat(monster('B', 4))]).ok, true);
    assert.equal(validateXyzSummon(target, [mat(monster('A', 4)), mat(monster('B', 3))]).ok, false);
  });
  it('checks Link material rating using Link monsters as rating value', () => {
    const target = monster('Link 3', 0, { linkRating: 3, summonRequirement: { kind: 'link', minMaterials: 2, linkRating: 3 } });
    assert.equal(validateLinkSummon(target, [mat(monster('A', 4)), mat(monster('Link 2', 0, { subtype: 'link', linkRating: 2 }))]).ok, true);
    assert.equal(validateLinkSummon(target, [mat(monster('A', 4)), mat(monster('B', 4))]).ok, false);
  });
  it('checks Pendulum scale interval and available zones', () => {
    assert.equal(validatePendulumSummon({ scales: [1, 8], candidates: [mat(monster('Level 4', 4), 'hand')], availableMonsterZones: 1 }).ok, true);
    assert.equal(validatePendulumSummon({ scales: [1, 8], candidates: [mat(monster('Level 8', 8), 'hand')], availableMonsterZones: 1 }).ok, false);
  });
  it('checks Ritual level threshold and rejects insufficient tribute total', () => {
    const target = monster('Ritual', 8, { summonRequirement: { kind: 'ritual', minMaterials: 1, ritualLevelRule: 'at-least' } });
    assert.equal(validateRitualSummon(target, [mat(monster('Tribute', 8), 'hand')]).ok, true);
    assert.equal(validateRitualSummon(target, [mat(monster('Tribute', 4), 'hand')]).ok, false);
  });
});
