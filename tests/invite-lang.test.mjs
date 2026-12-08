import assert from 'node:assert/strict';
import test from 'node:test';
import { inviteURL } from '../app/game/invite.js';

// ?lang= must survive invite generation: inviteURL only rewrites the hash,
// so the language query chosen by the beneficiary travels with the link.
test('invite links keep the ?lang= query chosen by the beneficiary', () => {
  const circle = {
    name: 'Casa',
    needs: ['Luz', 'Água'],
    cycle: 42,
    root: '1',
    commitments: ['10', '11'],
    salts: ['a', 'b'],
    contractId: 'CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
    contractVersion: 2,
    seats: [
      {
        secret: '23',
        allowance: 100,
        directions: [0, 0],
        siblings: ['0', '2'],
      },
    ],
  };
  for (const lang of ['pt-BR', 'en', 'zh-CN']) {
    const url = new URL(
      inviteURL(circle, 0, `https://unit.invalid/?lang=${lang}#vila`),
    );
    assert.equal(url.searchParams.get('lang'), lang);
    assert.match(url.hash, /^#entrada=/);
    const payload = JSON.parse(
      Buffer.from(url.hash.slice(9), 'base64url').toString(),
    );
    assert.equal(payload.name, 'Casa');
  }
});
