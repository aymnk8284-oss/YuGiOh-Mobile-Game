#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const db=JSON.parse(await fs.readFile(path.join(ROOT,'src/yugioh/data/officialCards.json'),'utf8'));
const manifest=JSON.parse(await fs.readFile(path.join(ROOT,'src/yugioh/data/imageManifest.json'),'utf8'));
const errors=[]; const ids=new Set(db.cards.map(r=>String(Number(r[0]))));
for(const [id,e] of Object.entries(manifest.cards)){
 if(!ids.has(id)) errors.push(`manifest-extra-id:${id}`);
 if(Number(e.cardId)!==Number(id)) errors.push(`id-mismatch:${id}`);
 if(!e.name) errors.push(`missing-name:${id}`);
 if(e.status==='verified-full'){
  if(!e.full||!e.sha256||!e.source?.url||!e.source?.name||!e.license?.evidence||!e.visuallyReviewed||!e.visualReview?.reviewedBy) errors.push(`incomplete-verification-metadata:${id}`);
  for(const key of ['full','thumbnail']) if(e[key] && /^https?:/i.test(e[key])) errors.push(`remote-runtime-image:${id}:${key}`);
 }
}
for(const r of db.cards){const id=String(Number(r[0])); if(!manifest.cards[id]) errors.push(`missing-manifest-entry:${id}`);}
console.log(JSON.stringify({cards:ids.size,manifestEntries:Object.keys(manifest.cards).length,errors:errors.length,details:errors.slice(0,50)},null,2));
if(errors.length)process.exitCode=1;
