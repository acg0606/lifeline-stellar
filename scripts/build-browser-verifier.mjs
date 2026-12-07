// Reuse the browser's published ceremony. A fresh ceremony would invalidate its proving key.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serializeVk } from '@caatinga/zk';
import { zKey } from 'snarkjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const contract = path.join(root, 'contracts/verifier');
const kit = path.join(root, 'public/kit');
const browserKey = JSON.parse(await readFile(path.join(root, 'app/game/key.json'), 'utf8'));
const provingKey = await zKey.exportVerificationKey(path.join(kit, 'vote.zkey'));
assert.deepEqual(provingKey, browserKey, 'browser circuit proving key does not match its verification key');

function keyPoints(key) {
  const { alpha, beta, gamma, delta, ic } = serializeVk(key);
  const g1 = p => Buffer.concat([p.x, p.y]);
  const g2 = p => Buffer.concat([...p.x, ...p.y]);
  return [g1(alpha), g2(beta), g2(gamma), g2(delta), ...ic.map(g1)];
}
const temp = await mkdtemp(path.join(tmpdir(), 'lifeline-verifier-'));
const publicPath = path.join(kit, 'verifier-v2.wasm');
const scratchPath = path.join(kit, 'verifier-v2.' + process.pid + '.tmp');
try {
  await mkdir(path.join(temp, 'src'));
  for (const file of ['Cargo.toml', 'Cargo.lock']) await cp(path.join(contract, file), path.join(temp, file));
  await cp(path.join(contract, 'src'), path.join(temp, 'src'), { recursive: true });

  // Caatinga's generated Soroban scaffold uses literal byte arrays for each curve point.
  const source = await readFile(path.join(contract, 'src/vk.rs'), 'utf8');
  const points = keyPoints(browserKey);
  let index = 0;
  const withKey = source.replace(/((?:G1|G2)Affine::from_array\(&env,\s*&\[)([\s\S]*?)(\]\))/g,
    (text, prefix, bytes, suffix) => {
      const replacement = points[index++];
      assert(replacement && replacement.length === (bytes.match(/0x[0-9a-f]{2}/gi) || []).length, 'unexpected verification key structure');
      return prefix + Array.from(replacement, b => '0x' + b.toString(16).padStart(2, '0')).join(', ') + suffix;
    });
  assert.equal(index, points.length, 'missing verification key points in generated Rust');
  await writeFile(path.join(temp, 'src/vk.rs'), withKey);

  const target = path.join(temp, 'target');
  const cargo = spawnSync('cargo', ['build', '--locked', '--target', 'wasm32v1-none', '--release',
    '--manifest-path', path.join(temp, 'Cargo.toml'), '--target-dir', target], { stdio: 'inherit' });
  if (cargo.error || cargo.status !== 0) throw cargo.error || Error('cargo failed: ' + cargo.status);
  const binary = await readFile(path.join(target, 'wasm32v1-none/release/verifier.wasm'));
  const exports = WebAssembly.Module.exports(new WebAssembly.Module(binary)).map(e => e.name);
  for (const name of ['open_bills', 'bill_round', 'cast_vote', 'close_round']) assert(exports.includes(name), 'missing contract export ' + name);
  await writeFile(scratchPath, binary);
  await rename(scratchPath, publicPath);
  console.log('Updated public/kit/verifier-v2.wasm using the published proving key.');
} finally {
  await rm(temp, { recursive: true, force: true });
  await rm(scratchPath, { force: true });
}
process.exit(0); // snarkjs holds an idle worker pool after exporting the key.
