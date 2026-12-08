#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dbPath = path.join(ROOT, 'src/yugioh/data/officialCards.json');
const db = JSON.parse(await fs.readFile(dbPath, 'utf8'));
const ids = [...new Set(db.cards.map(row => Number(row[0])).filter(Number.isSafeInteger))];
const idSet = new Set(ids.map(String));
function jpegDimensions(buf) {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) throw new Error('invalid JPEG signature');
  let i=2;
  while (i+9<buf.length) {
    if(buf[i]!==0xff){i++;continue;} const m=buf[i+1]; i+=2;
    if(m===0xd8||m===0xd9||(m>=0xd0&&m<=0xd7)) continue;
    if(i+2>buf.length) break; const len=buf.readUInt16BE(i); if(len<2||i+len>buf.length) break;
    if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(m)) return {height:buf.readUInt16BE(i+3),width:buf.readUInt16BE(i+5)};
    i+=len;
  } throw new Error('cannot read JPEG dimensions');
}
async function scan(dir, knownIds=null) {
 let files=[]; try{files=await fs.readdir(dir);}catch{return {directory:dir,files:0,valid:0,missing:knownIds?knownIds.length:0,corrupt:[],extras:[],dimensions:{},bytes:0,duplicates:[]};}
 const relevant=files.filter(x=>x.toLowerCase().endsWith('.jpg'));
 const hashes=new Map(), dimensions={}, corrupt=[], extras=[]; let valid=0,bytes=0; const found=new Set();
 for(const name of relevant){ const stem=path.basename(name,'.jpg'); const p=path.join(dir,name); const b=await fs.readFile(p); bytes+=b.length;
  if(knownIds && !knownIds.has(stem)){extras.push(name);continue;}
  try{const d=jpegDimensions(b); if(d.width<100||d.height<100) throw new Error(`too small ${d.width}x${d.height}`); valid++;found.add(stem); const k=`${d.width}x${d.height}`;dimensions[k]=(dimensions[k]||0)+1; const h=crypto.createHash('sha256').update(b).digest('hex');const a=hashes.get(h)||[];a.push(stem);hashes.set(h,a);}
  catch(e){corrupt.push({file:name,reason:String(e)});}
 }
 const duplicates=[...hashes.entries()].filter(([,a])=>a.length>1).map(([sha256,cardIds])=>({sha256,cardIds}));
 return {directory:dir,files:relevant.length,valid,missing:knownIds?[...knownIds].filter(id=>!found.has(id)).length:0,corrupt,extras,dimensions,bytes,duplicates};
}
const legacy=await scan(path.join(ROOT,'public/cards'),idSet);
const verified=await scan(path.join(ROOT,'public/cards_verified'),new Set((db.verifiedArtIds||[]).map(String)));
const cardBack=legacy.extras.filter(x=>x==='card-back.jpg');
const report={generatedAt:new Date().toISOString(),totalUniqueCardIds:ids.length,legacy: {...legacy,cardBackSupportFiles:cardBack.length},verifiedSourceMapped:verified,visuallyReviewedCardImages:0,visualReviewStatus:'NOT PERFORMED',visualReviewReason:'No online reference images could be retrieved in this run; filename/ID and JPEG integrity are not proof of visual identity.',sourceProvenance:'Legacy public/cards files have no per-file source manifest. Do not label them Konami-official. New cards_verified files, if present, must be sourced and mapped through YGOPRODeck API v7.',runtimeExternalImageUrls:0,apkBuilt:false,offlineInstalledTest:false};
await fs.mkdir(path.join(ROOT,'reports'),{recursive:true});
await fs.writeFile(path.join(ROOT,'reports/card-image-audit.json'),JSON.stringify(report,null,2));
console.log(JSON.stringify({totalCards:ids.length,legacyFiles:legacy.files,legacyValidCardIds:legacy.valid,legacySupportCardBack:cardBack.length,legacyMissing:legacy.missing,legacyCorrupt:legacy.corrupt.length,legacyDimensions:legacy.dimensions,legacyBytes:legacy.bytes,legacyDuplicateGroups:legacy.duplicates.length,verifiedFiles:verified.files,verifiedMissing:verified.missing,visualReview:'NOT PERFORMED'},null,2));
if(legacy.corrupt.length||verified.corrupt.length) process.exitCode=2;
