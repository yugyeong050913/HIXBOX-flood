import { defineConfig } from 'vite';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { brotliCompressSync, constants } from 'node:zlib';

const outDir = 'dist';
const modelDir = 'public/models/explore';

function packageSchool() {
  const target = outDir + '/models/explore';
  fs.mkdirSync(target, { recursive: true });
  const raw = fs.readFileSync(modelDir + '/render.glb');
  if (raw.toString('ascii', 0, 4) !== 'glTF') {
    throw new Error('학교 모델이 없습니다. git lfs pull 후 다시 빌드하세요.');
  }
  const packed = brotliCompressSync(raw, { params: { [constants.BROTLI_PARAM_QUALITY]: 6 } });
  const parts = [];
  const size = 20_000_000;
  for (let start = 0; start < packed.length; start += size) {
    const chunk = packed.subarray(start, start + size);
    const file = `model-${String(parts.length + 1).padStart(2, '0')}.bin`;
    fs.writeFileSync(target + '/' + file, chunk);
    parts.push({ file, bytes: chunk.length });
  }
  fs.writeFileSync(target + '/model-parts.json', JSON.stringify({
    encoding: 'brotli', modelBytes: raw.length, compressedBytes: packed.length,
    sha256: crypto.createHash('sha256').update(raw).digest('hex'), parts,
  }, null, 2));
  for (const file of ['collision.bin.gz', 'doors.json', 'navigation.json', 'elevator.json']) {
    fs.copyFileSync(modelDir + '/' + file, target + '/' + file);
  }
  fs.cpSync('public/audio', outDir + '/audio', { recursive: true });
  fs.writeFileSync(outDir + '/.nojekyll', '');
}

export default defineConfig({
  base: '/HIXBOX-flood/',
  define: { 'import.meta.env.VITE_PACKAGED_SCHOOL': JSON.stringify('1') },
  build: { outDir, copyPublicDir: false, chunkSizeWarningLimit: 800 },
  worker: { format: 'es' },
  plugins: [{ name: 'lossless-school-parts', apply: 'build', writeBundle: packageSchool }],
});
