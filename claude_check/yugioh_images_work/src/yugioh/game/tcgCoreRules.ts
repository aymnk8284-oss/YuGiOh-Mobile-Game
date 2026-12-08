import type { TurnPhase } from '../types/game';

/** Standard TCG Tribute requirement for a Normal Summon/Set. Card-specific text may override it. */
export function getRequiredTributes(level?: number, explicitRequirement?: number): number {
  if (explicitRequirement !== undefined && Number.isFinite(explicitRequirement)) {
    return Math.max(0, Math.floor(explicitRequirement));
  }
  if (level === undefined || !Number.isFinite(level) || level <= 4) return 0;
  if (level <= 6) return 1;
  return 2;
}

/** The first player cannot enter the Battle Phase during their first turn of the Duel. */
export function canEnterBattlePhase(turnNumber: number, isFirstPlayerTurn: boolean): boolean {
  return !(turnNumber === 1 && isFirstPlayerTurn);
}

/**
 * Legal forward transitions used by the current turn UI.
 * If Battle Phase is skipped, the player proceeds from Main Phase 1 to End Phase;
 * Main Phase 2 follows Battle Phase only. Ending the turn is a separate handoff.
 */
export function canAdvancePhase(
  current: TurnPhase,
  next: TurnPhase,
  opts: { turnNumber: number; isFirstPlayerTurn: boolean }
): boolean {
  const allowed: Record<TurnPhase, TurnPhase[]> = {
    draw: ['standby'],
    standby: ['main1'],
    main1: ['battle', 'end'],
    battle: ['main2', 'end'],
    main2: ['end'],
    end: ['draw'],
  };
  if (!allowed[current].includes(next)) return false;
  if (next === 'battle' && !canEnterBattlePhase(opts.turnNumber, opts.isFirstPlayerTurn)) return false;
  return true;
}
