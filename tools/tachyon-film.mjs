// Turn a SeifertSurface precomputed film into a Tachyon scene file.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tachyonScene } from '../web/js/tachyon-scene.mjs';

const require = createRequire(import.meta.url);
const { decode } = require('../web/js/precomputed.js');
const SoapFilm = require('../web/js/soap-film.js');
const Minimal = require('../web/js/minimal.js');
const { boundaryLoops } = require('../web/js/seifert.js');
const [input, output, sizeArgument = '640'] = process.argv.slice(2);
const size = Number(sizeArgument);
if (!input || !output || !Number.isInteger(size) || size < 1) {
  throw new Error('Usage: node tools/tachyon-film.mjs film.bin scene.dat [resolution]');
}
const data = readFileSync(input);
const mesh = decode(data.buffer.slice(data.byteOffset, data.byteOffset+data.byteLength));
mesh.loops = boundaryLoops(mesh.tri, mesh.V);
mesh.fixed = new Uint8Array(mesh.V);
for (const loop of mesh.loops) for (const vertex of loop) mesh.fixed[vertex] = 1;
const soap = { thickness: SoapFilm.thickness(mesh, Minimal), color: SoapFilm.color, opacity: 0.35 };
writeFileSync(output, tachyonScene(mesh, { width: size, wireRadius: 0.036, soap }));
