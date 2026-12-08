#!/usr/bin/env node
/** Import a user-owned/licensed image batch. Never downloads from remote URLs and never overwrites existing assets. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DB = path.join(ROOT, 'src/yugioh/data/officialCards.json');
const MANIFEST = path.join(ROOT, 'src/yugioh/data/imageManifest.json');
const INCOMING = path.join(ROOT, 'incoming/card-images');
const REPORTS = path.join(ROOT, 'reports');
const FULL_DIR = path.join(ROOT, 'public/card-images/full');
const THUMB_DIR = path.join(ROOT, 'public/card-images/thumb');
const arg = (name) => { const i = process.argv.indexOf(name); return i >= 0 ? process.argv[i + 1] : null; };
const batchFile = arg('--batch') || 'batch.json';
const batchPath = path.resolve(INCOMING, batchFile);
const sha256 = (b) => crypto.createHash('sha256').update(b).digest('hex');
const normalize = (s) => String(s || '').normalize('NFKC').trim().toLocaleLowerCase('en');

function dimensions(buf, ext) {
  if (ext === '.png') {
    if (buf.toString('hex', 0, 8) !== '89504e470d0a1a0a') throw new Error('invalid PNG');
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  if (ext === '.webp') {
    if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WEBP') throw new Error('invalid WebP');
    const kind = buf.toString('ascii', 12, 16);
    if (kind === 'VP8X') return { width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3) };
    if (kind === 'VP8 ') return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
    if (kind === 'VP8L') return { width: 1 + (((buf[22] & 0x3f) << 8) | buf[21]), height: 1 + (((buf[24] & 0x0f) << 10) | (buf[23] << 2) | ((buf[22] & 0xc0) >> 6)) };
    throw new Error('unsupported WebP encoding');
  }
  if (ext !== '.jpg' && ext !== '.jpeg') throw new Error(`unsupported image extension ${ext}`);
  if (buf[0] !== 0xff || buf[1] !== 0xd8) throw new Error('invalid JPEG');
  let i = 2;
  while (i + 9 < buf.length) {
    if (buf[i] !== 0xff) { i++; continue; }
    const marker = buf[i + 1]; i += 2;
    if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    const len = buf.readUInt16BE(i);
    if (len < 2 || i + len > buf.length) break;
    if ([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)) return { height: buf.readUInt16BE(i + 3), width: buf.readUInt16BE(i + 5) };
    i += len;
  }
  throw new Error('JPEG dimensions unreadable');
}
async function atomicCopy(source, target) {
  await fs.mkdir(path.dirname(target), { recursive: true });
  const temp = `${target}.${process.pid}.part`;
  await fs.copyFile(source, temp, fs.constants.COPYFILE_EXCL);
  await fs.rename(temp, target);
}

const db = JSON.parse(await fs.readFile(DB, 'utf8'));
const manifest = JSON.parse(await fs.readFile(MANIFEST, 'utf8'));
const cards = new Map(db.cards.map(row => [String(Number(row[0])), { id: Number(row[0]), name: row[1] }]));
const batch = JSON.parse(await fs.readFile(batchPath, 'utf8'));
if (!Array.isArray(batch.items) || !batch.items.length) throw new Error('batch.json must contain non-empty items[]');
const results = [];
for (const item of batch.items) {
  const id = String(Number(item.cardId));
  const card = cards.get(id);
  try {
    if (!card) throw new Error('unknown-card-id');
    if (normalize(item.cardName) !== normalize(card.name)) throw new Error(`card-name-mismatch: expected "${card.name}"`);
    if (!item.sourceName || !item.sourceUrl || !item.licenseEvidence || !item.fullFile) throw new Error('missing-provenance-or-license-evidence');
    if (item.visuallyReviewed !== true || !item.reviewedBy || !item.reviewedAt) throw new Error('human-visual-review-required');
    if (manifest.cards[id]?.status === 'verified-full') throw new Error('already-imported; refusing overwrite');
    const fullSource = path.resolve(INCOMING, item.fullFile);
    if (!fullSource.startsWith(INCOMING + path.sep)) throw new Error('fullFile must remain inside incoming/card-images');
    const fullBytes = await fs.readFile(fullSource);
    const fullExt = path.extname(fullSource).toLowerCase();
    const fullDim = dimensions(fullBytes, fullExt);
    const ratio = fullDim.width / fullDim.height;
    if (fullDim.width < 400 || fullDim.height < 580 || ratio < 0.55 || ratio > 0.78) throw new Error(`not-a-full-card-shape-or-resolution: ${fullDim.width}x${fullDim.height}`);
    const fullHash = sha256(fullBytes);
    const fullName = `${id}${fullExt}`;
    const fullTarget = path.join(FULL_DIR, fullName);
    try { await fs.access(fullTarget); throw new Error('target-exists-refusing-overwrite'); } catch (e) { if (e.message === 'target-exists-refusing-overwrite') throw e; }

    // Validate the thumbnail completely before writing either file.
    let thumbPath = null;
    let thumbHash = null;
    let thumbSource = null;
    let thumbTarget = null;
    if (item.thumbnailFile) {
      thumbSource = path.resolve(INCOMING, item.thumbnailFile);
      if (!thumbSource.startsWith(INCOMING + path.sep)) throw new Error('thumbnailFile must remain inside incoming/card-images');
      const thumbBytes = await fs.readFile(thumbSource);
      const thumbExt = path.extname(thumbSource).toLowerCase();
      const thumbDim = dimensions(thumbBytes, thumbExt);
      if (thumbDim.width < 80 || thumbDim.height < 120 || Math.abs(thumbDim.width / thumbDim.height - ratio) > 0.12) throw new Error('thumbnail-dimensions-or-aspect-ratio-invalid');
      thumbHash = sha256(thumbBytes);
      const thumbName = `${id}${thumbExt}`;
      thumbTarget = path.join(THUMB_DIR, thumbName);
      try { await fs.access(thumbTarget); throw new Error('thumbnail-target-exists-refusing-overwrite'); } catch (e) { if (e.message === 'thumbnail-target-exists-refusing-overwrite') throw e; }
      thumbPath = `./card-images/thumb/${thumbName}`;
    }
    await atomicCopy(fullSource, fullTarget);
    if (thumbSource && thumbTarget) await atomicCopy(thumbSource, thumbTarget);

    manifest.cards[id] = {
      cardId: card.id, name: card.name,
      full: `./card-images/full/${fullName}`,
      thumbnail: thumbPath,
      legacyArtwork: manifest.cards[id]?.legacyArtwork || null,
      source: { name: item.sourceName, url: item.sourceUrl, retrievedAt: new Date().toISOString() },
      license: { status: item.licenseStatus || 'documented', evidence: item.licenseEvidence },
      sha256: fullHash,
      status: 'verified-full',
      visuallyReviewed: true,
      visualReview: { reviewedBy: item.reviewedBy, reviewedAt: item.reviewedAt, matchedCardName: card.name, matchedCardId: card.id },
      dimensions: fullDim,
      bytes: fullBytes.length,
      thumbnailSha256: thumbHash,
    };
    results.push({ cardId: card.id, cardName: card.name, status: 'imported', sha256: fullHash, bytes: fullBytes.length, dimensions: fullDim });
  } catch (error) {
    results.push({ cardId: Number(item.cardId) || null, cardName: item.cardName || null, status: 'rejected', reason: String(error.message || error) });
  }
}
await fs.writeFile(MANIFEST, JSON.stringify(manifest, null, 2));
await fs.mkdir(REPORTS, { recursive: true });
const fullCount = Object.values(manifest.cards).filter(x => x.status === 'verified-full' && x.full).length;
const report = { generatedAt: new Date().toISOString(), batchFile, processed: results.length, imported: results.filter(x => x.status === 'imported').length, rejected: results.filter(x => x.status === 'rejected').length, totalCards: cards.size, verifiedFullImages: fullCount, missingFullImages: cards.size - fullCount, results, note: 'Importer validates provenance fields, permission evidence, image dimensions and hashes. Visual identity is asserted only from a human review record supplied in the batch; the tool cannot independently recognize card artwork.' };
await fs.writeFile(path.join(REPORTS, `image-import-${Date.now()}.json`), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ processed: report.processed, imported: report.imported, rejected: report.rejected, verifiedFullImages: fullCount, missingFullImages: report.missingFullImages }, null, 2));
if (report.rejected) process.exitCode = 2;
