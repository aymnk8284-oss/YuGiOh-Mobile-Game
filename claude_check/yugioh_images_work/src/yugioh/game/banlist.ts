// ============================================================================
// Data-driven Banlist validator.
//
// Applies the OCG/TCG Forbidden & Limited list to the COMBINED
// Main Deck + Extra Deck + Side Deck. The list is loaded from a JSON data file
// (src/data/banlist.json) so it can be refreshed WITHOUT editing engine code.
// This file is a representative snapshot — refresh banlist.json before use.
// ============================================================================

import { Card } from '../types/game';
import banlistJson from '../data/banlist.json';

export type BanlistStatus = 'Banned' | 'Limited' | 'Semi-Limited';

interface BanlistEntry {
  name: string;
  status: BanlistStatus;
}

interface BanlistFile {
  version: string;
  updated: string;
  note: string;
  statuses: BanlistStatus[];
  list: BanlistEntry[];
}

const banlistFile = banlistJson as unknown as BanlistFile;

// Max copies allowed per status (across Main + Extra + Side combined).
const COPY_LIMITS: Record<BanlistStatus, number> = {
  Banned: 0,
  Limited: 1,
  'Semi-Limited': 2,
};

export function getBanlistVersion(): string {
  return banlistFile.version;
}

export function getBanlistNote(): string {
  return banlistFile.note;
}

// Case-insensitive status lookup by English card name.
export function getBanlistStatus(cardNameEn: string): BanlistStatus | null {
  const q = cardNameEn.trim().toLowerCase();
  for (const entry of banlistFile.list) {
    if (entry.name.trim().toLowerCase() === q) {
      return entry.status;
    }
  }
  return null;
}

export interface BanlistViolation {
  cardName: string;
  status: BanlistStatus;
  count: number;
  limit: number;
  reason: string;
}

// Validate the combined Main + Extra + Side deck against the banlist.
export function validateBanlist(main: Card[], extra: Card[], side: Card[]): BanlistViolation[] {
  const combined = [...main, ...extra, ...side];
  // Count copies by English name (banlist applies to the combined deck).
  const counts = new Map<string, number>();
  for (const c of combined) {
    const key = c.nameEn.trim().toLowerCase();
    counts.set(key, (counts.get(key) || 0) + 1);
  }

  const violations: BanlistViolation[] = [];
  for (const entry of banlistFile.list) {
    const key = entry.name.trim().toLowerCase();
    const count = counts.get(key) || 0;
    const limit = COPY_LIMITS[entry.status];
    if (count > limit) {
      violations.push({
        cardName: entry.name,
        status: entry.status,
        count,
        limit,
        reason:
          entry.status === 'Banned'
            ? 'Banned — 0 copies allowed.'
            : `${entry.status} — max ${limit} copy${limit === 1 ? '' : 'ies'} allowed, deck has ${count}.`,
      });
    }
  }

  return violations;
}

// A card is legal if its banlist status allows its copy count.
export function isCardLegal(cardNameEn: string, copyCount: number): boolean {
  const status = getBanlistStatus(cardNameEn);
  if (!status) return true; // not on the list -> legal (unlimited)
  return copyCount <= COPY_LIMITS[status];
}
