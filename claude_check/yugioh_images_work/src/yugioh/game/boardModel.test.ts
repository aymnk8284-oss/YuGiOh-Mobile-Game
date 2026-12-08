import test from 'node:test';
import assert from 'node:assert/strict';
import type { Card, MonsterSlot, Player } from '../types/game.ts';
import {
  attachXyzMaterials,
  canPlaceExtraDeckMonster,
  createDuelBoard,
  detachXyzMaterial,
  getLegalExtraDeckDestinations,
  getLinkedMainMonsterZones,
} from './boardModel.ts';

const card = (id: string, subType: Card['subType'] = 'effect', extra: Partial<Card> = {}): Card => ({
  id, name: id, nameEn: id, type: 'monster', subType, image: '', desc: '', howToUse: '',
  set: '', setCode: '', rarity: 'Common', ...extra,
});
const slot = (c: Card): MonsterSlot => ({
  card: c, position: 'face-up-atk', hasAttacked: false, canChangePosition: true,
  turnsOnField: 0, summonedTurn: 1, positionChangedTurn: null,
});
const player = (id: string, monsters: (MonsterSlot | null)[] = [null, null, null, null, null]): Player => ({
  id, name: id, avatar: '', lp: 8000, deck: [], hand: [], graveyard: [], banished: [], extraDeck: [],
  fieldSpell: null, monsters, spellsTraps: [null, null, null, null, null],
  normalSummonedThisTurn: false, hasDrawnThisTurn: false,
});

test('two Extra Monster Zones are shared and initially empty', () => {
  const board = createDuelBoard();
  assert.equal(board.extraMonsterZones.length, 2);
  assert.deepEqual(board.extraMonsterZones.map(zone => zone.card), [null, null]);
});

test('Extra Deck destination is legal in either unoccupied shared Extra Monster Zone', () => {
  const board = createDuelBoard();
  const players: [Player, Player] = [player('p1'), player('p2')];
  assert.deepEqual(getLegalExtraDeckDestinations(board, players, 'player'), [
    { location: 'extra_monster', zoneIndex: 0 },
    { location: 'extra_monster', zoneIndex: 1 },
  ]);
  assert.equal(canPlaceExtraDeckMonster(board, players, 'player', { location: 'extra_monster', zoneIndex: 1 }), true);
});

test('occupied shared Extra Monster Zone is unavailable to both players', () => {
  const board = createDuelBoard();
  board.extraMonsterZones[0] = { card: slot(card('link', 'link')), controller: 'player' };
  const players: [Player, Player] = [player('p1'), player('p2')];
  assert.equal(canPlaceExtraDeckMonster(board, players, 'opponent', { location: 'extra_monster', zoneIndex: 0 }), false);
});

test('face-up Link arrows expose only mapped own-side Main Monster Zones', () => {
  const link = slot(card('arrow-link', 'link', { linkArrows: ['bottom-left', 'bottom-right'] }));
  const players: [Player, Player] = [player('p1', [link, null, null, null, null]), player('p2')];
  assert.deepEqual([...getLinkedMainMonsterZones(players, 'player')].sort(), [0, 4]);
  const board = createDuelBoard();
  assert.equal(canPlaceExtraDeckMonster(board, players, 'player', { location: 'main_monster', zoneIndex: 4 }), true);
  assert.equal(canPlaceExtraDeckMonster(board, players, 'player', { location: 'main_monster', zoneIndex: 2 }), false);
});

test('Xyz materials attach only to Xyz Monsters and detach to requested destination', () => {
  const xyz = slot(card('xyz', 'xyz'));
  const materialA = card('material-a');
  const materialB = card('material-b');
  const withMaterials = attachXyzMaterials(xyz, [materialA, materialB]);
  assert.equal(withMaterials.xyzMaterials?.length, 2);
  const detached = detachXyzMaterial(withMaterials, 0, 'banished');
  assert.equal(detached.detached.id, 'material-a');
  assert.equal(detached.destination, 'banished');
  assert.deepEqual(detached.monster.xyzMaterials?.map(c => c.id), ['material-b']);
  assert.throws(() => attachXyzMaterials(slot(card('normal')), [materialA]), /only be attached/);
});

test('invalid Xyz material index is rejected', () => {
  assert.throws(() => detachXyzMaterial(slot(card('xyz', 'xyz')), 0), /Invalid Xyz Material/);
});
