import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { canAdvancePhase, canEnterBattlePhase, getRequiredTributes } from './tcgCoreRules.ts';
import { canActivateInDamageStep } from './chain.ts';

describe('TCG core turn and Tribute rules', () => {
  it('applies the standard Tribute count by Level', () => {
    assert.equal(getRequiredTributes(1), 0);
    assert.equal(getRequiredTributes(4), 0);
    assert.equal(getRequiredTributes(5), 1);
    assert.equal(getRequiredTributes(6), 1);
    assert.equal(getRequiredTributes(7), 2);
    assert.equal(getRequiredTributes(12), 2);
  });

  it('respects explicit card-specific Tribute metadata', () => {
    assert.equal(getRequiredTributes(4, 1), 1);
    assert.equal(getRequiredTributes(8, 3), 3);
    assert.equal(getRequiredTributes(undefined, 0), 0);
  });

  it('prevents the first player from entering Battle Phase on turn one', () => {
    assert.equal(canEnterBattlePhase(1, true), false);
    assert.equal(canEnterBattlePhase(1, false), true);
    assert.equal(canEnterBattlePhase(2, true), true);
  });

  it('allows only forward phase transitions and allows skipping Battle Phase', () => {
    const opts = { turnNumber: 2, isFirstPlayerTurn: false };
    assert.equal(canAdvancePhase('draw', 'standby', opts), true);
    assert.equal(canAdvancePhase('standby', 'main1', opts), true);
    assert.equal(canAdvancePhase('main1', 'end', opts), true);
    assert.equal(canAdvancePhase('main1', 'battle', opts), true);
    assert.equal(canAdvancePhase('battle', 'main2', opts), true);
    assert.equal(canAdvancePhase('battle', 'end', opts), true);
    assert.equal(canAdvancePhase('draw', 'main1', opts), false);
    assert.equal(canAdvancePhase('main1', 'main2', opts), false);
    assert.equal(canAdvancePhase('main2', 'main1', opts), false);
  });

  it('blocks the first player from entering Battle Phase on their opening turn', () => {
    assert.equal(canAdvancePhase('main1', 'battle', { turnNumber: 1, isFirstPlayerTurn: true }), false);
  });
});


describe('Damage Step activation classification', () => {
  it('allows Counter Trap speed and explicitly classified card-text exceptions', () => {
    assert.equal(canActivateInDamageStep(3), true);
    assert.equal(canActivateInDamageStep(2), false);
    assert.equal(canActivateInDamageStep(2, true), true);
    assert.equal(canActivateInDamageStep(1, true), true);
  });
});
