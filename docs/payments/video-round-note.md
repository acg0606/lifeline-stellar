# Video demo round — decision note (8 Dec 2026)

## Decision
The video demo uses the open bill **Medicamentos (id 2)** — goal 5 test XLM,
0 paid — instead of a new dedicated 3 XLM bill.

## Why no new deploy (evidence)
A new dedicated deploy was attempted from this VM and ruled out:
- Stellar CLI 28.0.0 was downloaded (the exact version the evidence script
  requires) and works locally (`stellar --version`).
- The recovery contract WASM was fetched from the chain with the Node SDK and
  its sha256 matches the deployed code exactly
  (`df441c28e1bb1f0101f8b7d7dd4c31db527dd00257d4fa9d3f537884371c8bb8`).
- But the `stellar` binary cannot open a network connection from this VM:
  `contract fetch` fails with `client error (Connect)` — with the RPC URL set
  explicitly, with the proxy variables unified, and with all proxy variables
  unset. Meanwhile `curl` and the Node SDK reach the same RPC endpoint fine
  (getHealth: healthy, latestLedger 6133118 at the time of the check).
- A pure-SDK deploy would produce a working instance, but it would NOT be a
  Caatinga deploy, and the bounty requires "Deploy the smart contract using
  Caatinga". So a new instance was not created here.
- The original evidence script (`scripts/payments/recovery-testnet.mjs`) can
  still be re-run on a machine where the Stellar CLI connects, if a fresh
  3 XLM round is wanted later. The historical evidence is untouched.

## Live state verified (8 Dec 2026, via SDK simulation)
- Bill 1 — Conta de energia: goal 30000000, paid 30000000 → settled.
  Consultation only.
- Bill 2 — Medicamentos: goal 50000000, paid 0 → open, ready for the demo.
  Recipient GAITI5LIESRVI6653GCPSHC2VI7BLCEKMDZLNTDPVFRN7CKQCO4REYE2.

## Video flow (Medicamentos, 5 XLM)
1. Circle priority → Medicamentos.
2. Activate a test wallet (Friendbot).
3. Pay 1 XLM → 4 XLM remaining + receipt.
4. Try 4.0000001 XLM → blocked; the app links the recorded preflight
   evidence (2.0000001 XLM rejected in simulation, no fee, no hash).
5. Pay the remaining 4 XLM → 0 balance, settled + second receipt.

The recorded 3 XLM round (1 XLM + 2 XLM, preflight rejection) stays the
evidence for the pitch deck; the video repeats the same flow live on the
open Medicamentos bill.
