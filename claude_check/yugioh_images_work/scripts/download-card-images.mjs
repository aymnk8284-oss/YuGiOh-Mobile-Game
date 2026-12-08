#!/usr/bin/env node
// Deliberately disabled: the previous implementation downloaded cropped artwork
// and mislabeled source-ID/file checks as image verification. Do not use it for full-card assets.
console.error('Bulk image download is disabled. It previously targeted cropped artwork and cannot establish redistribution rights or visual identity.');
console.error('Use npm run cards:import-licensed -- --batch <batch.json> for user-owned/licensed full-card images.');
process.exit(2);
