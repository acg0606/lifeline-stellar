# Vila Estelar — ZK · new executions (video recording, 8 Dec 2026)

Recorded live in the app during the final video demo (branch `muse/zk-hq-i18n-demo`).
The ZK demo runs LOCALLY (fictional credits, no money moves, no on-chain
transaction): beneficiary Lia creates "Lia's Circle" with 5 bills
(Rent, Electricity, Transport, Groceries, Water), supporter Nico reserves
36 credits and votes Groceries with a real Groth16 proof generated in the
browser, the ranking updates (Groceries 1st, 36), Lia closes the round and
marks Groceries paid, and the ZK Archive shows the historical testnet round.

## What is new here vs. what is historical

- NEW (recorded 8 Dec 2026, local only): the 5-bill circle, the 36-credit
  Groceries vote with a browser-generated Groth16 proof, the close + paid
  mark. No testnet transaction, no hash, no ledger — by design.
- HISTORICAL (shown in the Archive, D5): the documented testnet round on
  contract `CBDXSILASB2LJ75EUQXCWQXCXEOAARZPBEONRJJSQ76Q5GHU4EJO3UXR`,
  cycle `1796680087597`, tally `[0, 0, 12, 0]` (rent, 12 credits).
  Receipts: valid `e0dc970f…` → Counted, redirected `86735082…` →
  InvalidProof, repeat `386e569d…` → AlreadyVoted, unregistered
  `fd99d7b9…` → UnknownNeed, close `75eda897…`.
  These receipts are historical evidence, NOT from this recording.
  The Archive demo re-verifies the redirected proof locally ("Invalid proof.")
  and lists the receipts — it does not create new on-chain state.

## Reproduction (local, no network needed for the demo itself)

See the per-track table in the final report: `npm ci`, `npm run web:build`,
serve `dist/` and follow the demo flow in the video. Proof path also
reproduced from a clean scratch copy: `npm run fixture`, `npm run zk:build`,
`npm run zk:prove`, `npm run test:proof` (exit 0).
