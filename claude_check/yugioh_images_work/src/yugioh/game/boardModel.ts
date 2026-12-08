import type { Card, LinkArrow, MonsterSlot, Player } from '../types/game';

export type BoardSide = 'player' | 'opponent';
export type MainMonsterZone = 0 | 1 | 2 | 3 | 4;
export type ExtraMonsterZoneIndex = 0 | 1;

export interface ExtraMonsterZone {
  card: MonsterSlot | null;
  /** The side that currently controls the monster in this shared zone. */
  controller: BoardSide | null;
}

/** Shared by both duelists. Extra Monster Zones must never be duplicated per player. */
export interface DuelBoard {
  extraMonsterZones: [ExtraMonsterZone, ExtraMonsterZone];
}

export interface CardPlacement {
  ownerId: string;
  controller: BoardSide;
  location: 'main_monster' | 'extra_monster';
  zoneIndex: number;
}

export const createDuelBoard = (): DuelBoard => ({
  extraMonsterZones: [
    { card: null, controller: null },
    { card: null, controller: null },
  ],
});

export function assertFiveMainMonsterZones(player: Pick<Player, 'monsters'>): void {
  if (player.monsters.length !== 5) {
    throw new Error(`A player must have exactly 5 Main Monster Zones; received ${player.monsters.length}`);
  }
}

export function getLinkArrowTargets(arrows: readonly LinkArrow[]): Set<MainMonsterZone> {
  const targets = new Set<MainMonsterZone>();
  // This maps a Link Monster's own-side downward arrows to the five Main Monster Zones.
  // Opponent-side and Extra Monster Zone geometry is handled by the board renderer/placement layer.
  const map: Partial<Record<LinkArrow, MainMonsterZone>> = {
    'bottom-left': 0,
    bottom: 2,
    'bottom-right': 4,
  };
  for (const arrow of arrows) {
    const target = map[arrow];
    if (target !== undefined) targets.add(target);
  }
  return targets;
}

export function getLinkedMainMonsterZones(players: [Player, Player], controller: BoardSide): Set<MainMonsterZone> {
  const source = players[controller === 'player' ? 0 : 1];
  const linked = new Set<MainMonsterZone>();
  for (const slot of source.monsters) {
    if (!slot || slot.position === 'face-down-def' || slot.card.subType !== 'link') continue;
    for (const zone of getLinkArrowTargets(slot.card.linkArrows ?? [])) linked.add(zone);
  }
  return linked;
}

export function getLegalExtraDeckDestinations(
  board: DuelBoard,
  players: [Player, Player],
  controller: BoardSide
): Array<{ location: 'extra_monster' | 'main_monster'; zoneIndex: number }> {
  const legal: Array<{ location: 'extra_monster' | 'main_monster'; zoneIndex: number }> = [];
  board.extraMonsterZones.forEach((zone, zoneIndex) => {
    if (!zone.card) legal.push({ location: 'extra_monster', zoneIndex });
  });
  const linked = getLinkedMainMonsterZones(players, controller);
  const player = players[controller === 'player' ? 0 : 1];
  for (const zoneIndex of linked) {
    if (!player.monsters[zoneIndex]) legal.push({ location: 'main_monster', zoneIndex });
  }
  return legal;
}

export function canPlaceExtraDeckMonster(
  board: DuelBoard,
  players: [Player, Player],
  controller: BoardSide,
  destination: { location: 'extra_monster' | 'main_monster'; zoneIndex: number }
): boolean {
  return getLegalExtraDeckDestinations(board, players, controller).some(
    candidate => candidate.location === destination.location && candidate.zoneIndex === destination.zoneIndex
  );
}

export function attachXyzMaterials(monster: MonsterSlot, materials: Card[]): MonsterSlot {
  if (monster.card.subType !== 'xyz') throw new Error('Xyz materials can only be attached to an Xyz Monster');
  if (materials.length === 0) throw new Error('At least one Xyz Material is required');
  return { ...monster, xyzMaterials: [...(monster.xyzMaterials ?? []), ...materials] };
}

export function detachXyzMaterial(
  monster: MonsterSlot,
  materialIndex: number,
  destination: 'graveyard' | 'banished' = 'graveyard'
): { monster: MonsterSlot; detached: Card; destination: 'graveyard' | 'banished' } {
  const materials = monster.xyzMaterials ?? [];
  if (!Number.isInteger(materialIndex) || materialIndex < 0 || materialIndex >= materials.length) {
    throw new Error('Invalid Xyz Material index');
  }
  const detached = materials[materialIndex];
  return {
    monster: { ...monster, xyzMaterials: materials.filter((_, index) => index !== materialIndex) },
    detached,
    destination,
  };
}

export function normalizeMonsterSlotOwnership(slot: MonsterSlot, ownerId: string, controllerId = ownerId): MonsterSlot {
  return { ...slot, ownerId, controllerId, location: 'main_monster', xyzMaterials: slot.xyzMaterials ?? [] };
}
