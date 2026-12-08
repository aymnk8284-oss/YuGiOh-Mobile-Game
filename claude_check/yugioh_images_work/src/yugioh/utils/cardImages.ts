import manifestJson from '../data/imageManifest.json';

type ImageEntry = {
  cardId: number;
  name: string;
  full: string | null;
  thumbnail: string | null;
  legacyArtwork: string | null;
  source: { name: string; url: string; retrievedAt: string } | null;
  license: { status: 'documented' | 'user-owned' | 'permission-granted'; evidence: string } | null;
  sha256: string | null;
  status: 'verified-full' | 'needs-full-image' | 'pending-review';
  visuallyReviewed?: boolean;
};

const entries = (manifestJson as { cards: Record<string, ImageEntry> }).cards;

/** Resolve only local assets. A full-card image is used only after provenance,
 * permission evidence, file validation and human visual review are recorded. */
export function getCardImageAsset(
  officialId: number | undefined,
  fallback: string | undefined,
  usage: 'thumbnail' | 'full' = 'thumbnail',
): string {
  if (officialId !== undefined) {
    const entry = entries[String(officialId)];
    if (entry?.status === 'verified-full' && entry.visuallyReviewed && entry.license && entry.source) {
      if (usage === 'full' && entry.full) return entry.full;
      if (usage === 'thumbnail' && entry.thumbnail) return entry.thumbnail;
      if (entry.full) return entry.full;
    }
    if (entry?.legacyArtwork) return entry.legacyArtwork;
  }
  return fallback || './cards/card-back.jpg';
}

export function hasVerifiedFullCardImage(officialId?: number): boolean {
  if (officialId === undefined) return false;
  const entry = entries[String(officialId)];
  return Boolean(entry?.status === 'verified-full' && entry.visuallyReviewed && entry.full && entry.license && entry.source);
}
