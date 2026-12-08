import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Card, MonsterSlot, Player } from '../types/game';
import {
  assignFromBottomView,
  endOfTurnHandoff,
  mustSkipOpeningDraw,
  projectHand,
  revealHandCards,
  selectDuelView,
} from './visibility.ts';
import { activateSpellFromHand, drawCard, executeAttack } from './duelEngine.ts';

function card(id: string, name: string, extra: Partial<Card> = {}): Card {
  return {
    id,
    name,
    nameEn: name,
    type: 'monster',
    subType: 'normal',
    atk: 1400,
    def: 1200,
    level: 4,
    image: `./cards/${id}.jpg`,
    desc: `أثر سري لـ ${name}`,
    howToUse: 'hidden',
    set: 'TEST',
    setCode: 'TEST-000',
    rarity: 'Common',
    ...extra,
  };
}

function player(id: string, name: string, extra: Partial<Player> = {}): Player {
  return {
    id,
    name,
    avatar: '',
    lp: 8000,
    deck: [],
    hand: [],
    graveyard: [],
    banished: [],
    extraDeck: [],
    fieldSpell: null,
    monsters: [null, null, null, null, null],
    spellsTraps: [null, null, null, null, null],
    normalSummonedThisTurn: false,
    hasDrawnThisTurn: false,
    ...extra,
  };
}

function slot(c: Card, position: MonsterSlot['position']): MonsterSlot {
  return {
    card: c,
    position,
    hasAttacked: false,
    canChangePosition: false,
    turnsOnField: 1,
    summonedTurn: 1,
    positionChangedTurn: null,
  };
}

describe('AI hand privacy', () => {
  const humanCard = card('h1', 'ساحر الظلام');
  const aiSecret = card('ai1', 'التنين الأبيض');
  const aiOther = card('ai2', 'البركان');
  const human = player('p1', 'يوجي', { hand: [humanCard] });
  const ai = player('p2', 'الكمبيوتر', { hand: [aiSecret, aiOther] });

  it('keeps the human on the bottom during the AI turn', () => {
    const onHumanTurn = selectDuelView({
      mode: 'ai',
      player1: human,
      player2: ai,
      activePlayerIndex: 1,
      localSeat: 1,
    });
    const onAiTurn = selectDuelView({
      mode: 'ai',
      player1: human,
      player2: ai,
      activePlayerIndex: 2,
      localSeat: 1,
    });
    assert.equal(onHumanTurn.bottom, human);
    assert.equal(onHumanTurn.top, ai);
    assert.equal(onAiTurn.bottom, human);
    assert.equal(onAiTurn.top, ai);
    assert.equal(onAiTurn.bottomCanAct, false);
    assert.equal(onHumanTurn.bottom.hand[0]?.name, 'ساحر الظلام');
  });

  it('renders the AI hand as backs with no name, art, or text', () => {
    const view = selectDuelView({
      mode: 'ai',
      player1: human,
      player2: ai,
      activePlayerIndex: 2,
      localSeat: 1,
    });
    const slots = projectHand(view.top.hand, { conceal: view.concealTopHand });
    assert.equal(slots.length, 2);
    const dumped = JSON.stringify(slots);
    assert.equal(slots.every(s => s.kind === 'back'), true);
    assert.equal(dumped.includes('التنين الأبيض'), false);
    assert.equal(dumped.includes('البركان'), false);
    assert.equal(dumped.includes('ai1'), false);
    assert.equal(dumped.includes('أثر سري'), false);
    assert.equal(dumped.includes('.jpg'), false);
  });

  it('reveals only the cards an effect names, for the rest of the turn', () => {
    const revealed = revealHandCards(ai, ['ai1', 'not-in-hand']);
    const slots = projectHand(revealed.hand, {
      conceal: true,
      revealedIds: new Set(revealed.revealedHandIds),
    });
    assert.equal(slots[0]?.kind, 'face');
    assert.equal(slots[1]?.kind, 'back');
    if (slots[0]?.kind === 'face') assert.equal(slots[0].card.name, 'التنين الأبيض');
    const dumped = JSON.stringify(slots[1]);
    assert.equal(dumped.includes('البركان'), false);

    const closed = endOfTurnHandoff(human, revealed);
    const after = projectHand(closed.waiting.hand, {
      conceal: true,
      revealedIds: new Set(closed.waiting.revealedHandIds ?? []),
    });
    assert.equal(after.every(s => s.kind === 'back'), true);
  });

  it('does not flip pass-and-play or local seats into the AI camera bug', () => {
    const pass = selectDuelView({
      mode: 'pass_and_play',
      player1: human,
      player2: ai,
      activePlayerIndex: 2,
      localSeat: 1,
    });
    assert.equal(pass.bottom, ai);
    assert.equal(pass.concealTopHand, true);

    const guest = selectDuelView({
      mode: 'local_p2p',
      player1: human,
      player2: ai,
      activePlayerIndex: 1,
      localSeat: 2,
    });
    assert.equal(guest.bottom, ai);
    assert.equal(guest.bottomCanAct, false);
    const back = assignFromBottomView({
      mode: 'ai',
      activePlayerIndex: 2,
      localSeat: 1,
      bottom: human,
      top: ai,
    });
    assert.equal(back.player1, human);
    assert.equal(back.player2, ai);
  });
});

describe('core TCG rules that the duel uses', () => {
  it('skips the opening draw and loses when a required draw cannot happen', () => {
    assert.equal(mustSkipOpeningDraw(1), true);
    assert.equal(mustSkipOpeningDraw(2), false);
    const empty = player('a', 'A', { deck: [], hand: [card('x', 'X')] });
    const effect = drawCard(empty, 'effect');
    assert.equal(effect.deckOut, true);
    assert.equal(effect.player.hand.length, 1);
    const withOne = player('a', 'A', { deck: [card('d', 'مسحوبة')], hand: [] });
    const ok = drawCard(withOne, 'effect');
    assert.equal(ok.deckOut, false);
    assert.equal(ok.player.hand.length, 1);
    assert.equal(ok.cardDrawn?.name, 'مسحوبة');
  });

  it('does not name a face-down monster until it is flipped', () => {
    const secret = card('fd', 'اسم سري مقلوب', { def: 2000 });
    const attacker = player('a', 'A', {
      monsters: [slot(card('atk', 'مهاجم', { atk: 1500 }), 'face-up-atk'), null, null, null, null],
    });
    const defender = player('b', 'B', {
      monsters: [slot(secret, 'face-down-def'), null, null, null, null],
    });
    const result = executeAttack(attacker, defender, 0, 0, 2);
    assert.equal(result.combatLog.includes('وحش مقلوب'), true);
    assert.equal(result.combatLog.indexOf('وحش مقلوب') < result.combatLog.indexOf('اسم سري مقلوب'), true);
    assert.equal(result.defender.monsters[0]?.position, 'face-up-def');
  });

  it('returns Change of Heart at the end of the turn and refuses illegal spell activation', () => {
    const stolen = slot(card('m', 'وحش مسروق'), 'face-up-atk');
    stolen.borrowedUntilEnd = true;
    const thief = player('t', 'T', { monsters: [stolen, null, null, null, null] });
    const owner = player('o', 'O');
    const back = endOfTurnHandoff(thief, owner);
    assert.equal(back.ending.monsters[0], null);
    assert.equal(back.waiting.monsters[0]?.card.name, 'وحش مسروق');
    assert.equal(back.waiting.monsters[0]?.borrowedUntilEnd, false);

    const knives = card('k', 'ألف سكين', {
      type: 'spell',
      subType: 'normal',
      effectId: 'thousand_knives',
      officialId: 63391643,
    });
    const caster = player('c', 'C', { hand: [knives] });
    const blocked = activateSpellFromHand(caster, owner, 0, 2);
    assert.ok(blocked.error);
    assert.equal(blocked.player.hand.length, 1);
  });
});
