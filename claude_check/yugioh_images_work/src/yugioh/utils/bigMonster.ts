import { Card } from '../types/game';

// الوحش "القوي" الذي يخرج من الورقة ويقف على الحلبة:
// هجومه الأساسي 2500 أو أكثر، أو مستواه 7 أو أكثر، أو إلهي، أو إكسوديا المحرّم.
export const BIG_MONSTER_MIN_ATK = 2500;
export const BIG_MONSTER_MIN_LEVEL = 7;

export function isBigMonster(card?: Card | null): boolean {
  if (!card || card.type !== 'monster') return false;
  if (card.isGod) return true;
  if (card.isExodia && card.exodiaPiece === 'head') return true;
  if ((card.atk ?? 0) >= BIG_MONSTER_MIN_ATK) return true;
  if ((card.level ?? 0) >= BIG_MONSTER_MIN_LEVEL) return true;
  return false;
}
