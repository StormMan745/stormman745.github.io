const fs = require('node:fs');
const path = require('node:path');
const esbuild = require('esbuild');
const desktop = path.resolve(__dirname, '..');
require('../../tools/pack-client.cjs')('desktop', esbuild);
// A PNG-compressed ICO is supported by Windows Vista and later.
const png = fs.readFileSync(path.join(desktop, 'icon.png'));
const header = Buffer.alloc(22);
header.writeUInt16LE(1, 2); header.writeUInt16LE(1, 4); // Zero width/height encode 256 in ICO.
header.writeUInt16LE(1, 10); header.writeUInt16LE(32, 12); header.writeUInt32LE(png.length, 14); header.writeUInt32LE(22, 18);
fs.writeFileSync(path.join(desktop, 'icon.ico'), Buffer.concat([header, png]));
console.log('Built local Windows app assets.');
