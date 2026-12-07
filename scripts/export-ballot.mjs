// Export only the proof, its public signals, the verification key and public choices.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const dir = '.artifacts/zk/main/';
const round = read('.local/round.json');
const snapshot = {
  vk: read(dir + 'verification_key.json'), proof: read(dir + 'proof.json'),
  signals: read(dir + 'public.json'), needs: round.needs
};
// Keep the archived interactive demo paired with its original on-chain receipts.
mkdirSync('evidence', {recursive: true});
writeFileSync('evidence/ballot-' + round.cycle + '.json', JSON.stringify(snapshot, null, 2) + '\n');
