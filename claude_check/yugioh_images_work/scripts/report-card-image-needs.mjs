#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const db = JSON.parse(await fs.readFile(path.join(ROOT,'src/yugioh/data/officialCards.json'),'utf8'));
const manifest = JSON.parse(await fs.readFile(path.join(ROOT,'src/yugioh/data/imageManifest.json'),'utf8'));
const rows = db.cards.map(r => ({ id:Number(r[0]), name:r[1] }));
const full = rows.filter(c => manifest.cards[String(c.id)]?.status === 'verified-full' && manifest.cards[String(c.id)]?.full && manifest.cards[String(c.id)]?.visuallyReviewed);
const missing = rows.filter(c => !full.some(x => x.id === c.id));
const report = { generatedAt:new Date().toISOString(), totalCards:rows.length, verifiedFullCardImages:full.length, missingFullCardImages:missing.length, missingCards:missing, fullImagePolicy:'Full card face only; cropped artwork is never accepted as the primary full image.', note:'This is a manifest coverage report. It does not claim human visual review unless a matching review record exists in the manifest.' };
await fs.mkdir(path.join(ROOT,'reports'),{recursive:true});
await fs.writeFile(path.join(ROOT,'reports/card-image-needs.json'),JSON.stringify(report,null,2));
console.log(JSON.stringify({totalCards:report.totalCards,verifiedFullCardImages:report.verifiedFullCardImages,missingFullCardImages:report.missingFullCardImages},null,2));
