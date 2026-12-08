# Vila Estelar — Recovery Payments · new testnet executions (video recording, 8 Dec 2026)

Recorded live in the app during the final video demo (branch `muse/payments-hq-i18n-demo`).
These are NEW executions, separate from the historical evidence in
`evidence/payments/recovery-testnet.json` (1 XLM + 2 XLM on the electricity bill).
Do not merge into the historical evidence files.

- Contract: `CAQ4EYDJTFED6WO6W4B4SVNTMIDG67JHP7OVGMDQGVFE2GHCH4HSKAHQ`
- Bill: Medicamentos (id 2), goal 5 XLM (50000000 stroops), recipient
  `GAITI5LIESRVI6653GCPSHC2VI7BLCEKMDZLNTDPVFRN7CKQCO4REYE2`
- Network: Stellar Testnet only. Donor wallet: fresh Friendbot-funded test
  account created in the recording browser (`GASRT7JO…NNHECLYG`, shown
  truncated in the UI). No mainnet, no real funds.

## Executions (in order, as shown in the video)

1. Pay 1 XLM (first contribution)
   - Hash: `49b8c0efff1a0e3bc1ddd4c377b4492ffcdee507a77b935aa9944d2b5212aaf3`
   - Ledger: 6133768 · Amount: 10000000 stroops (1 XLM) · Bill id: 2
   - Result: balance due 5 → 4 XLM. Receipt shown in the app ("Testnet receipts").
   - Explorer: https://stellar.expert/explorer/testnet/tx/49b8c0efff1a0e3bc1ddd4c377b4492ffcdee507a77b935aa9944d2b5212aaf3

2. Overpayment attempt 4.0000001 XLM — BLOCKED, no transaction
   - No hash, no fee, no ledger. The app refused before sending:
     "The amount must fit the open balance." + preflight panel (recorded round:
     2.0000001 XLM rejected in simulation, no fee, no hash).
   - Result: balance stayed at 4 XLM due.

3. Pay remaining 4 XLM (settle)
   - Hash: `e1464a676951a2f6fac8f8559e6d831d502a2519eeeee40e88dbf8bd5903e340`
   - Ledger: 6133770 · Amount: 40000000 stroops (4 XLM) · Bill id: 2
   - Result: balance due 4 → 0 XLM, bill "Settled". Second receipt shown in the app.
   - Explorer: https://stellar.expert/explorer/testnet/tx/e1464a676951a2f6fac8f8559e6d831d502a2519eeeee40e88dbf8bd5903e340

## On-chain confirmation (read-only, after the recording)

`bill(2)` on the contract returns: goal 50000000, paid 50000000,
recipient `GAITI5LIESRVI6653GCPSHC2VI7BLCEKMDZLNTDPVFRN7CKQCO4REYE2`
(checked 8 Dec 2026, latest ledger 6133873). Medicamentos is now fully paid;
a re-record of the same 1 + 4 XLM flow on this bill is no longer possible.
