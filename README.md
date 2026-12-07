# Vila Estelar · Recovery Payments

A family can ask its support circle which bill to prioritize, then receive test XLM contributions toward a registered bill. Each supporter chooses an amount. The Recovery contract sends it directly to the bill’s designated recipient and records how much of the target remains. The original private vote and the new financial transaction require separate actions.

[Open the payments app](https://acg0606.github.io/lifeline-stellar/payments/) · [Watch the payment demo](https://acg0606.github.io/lifeline-stellar/payments/demo/recovery-payments.mp4) · [GrantFox challenge](https://bounties.grantfox.xyz/events/caatinga-bounties/bounties/195e5261-3c70-46df-8ae3-d64ac99ab44b)

## Try it

Open the app to see the example bills and their progress. Only Stellar Testnet and faucet-funded test XLM are used. Open the voting screen to explore the family’s original priority-setting flow. Bill labels in this demo are synthetic.

## Reproduce the contract and payment run

Use Node 22, Rust 1.91.1, Stellar CLI 28.0.0 and the Caatinga 3.14.0 version installed by the lockfile. Start with a fresh checkout. The exercise deploys a new instance and writes its local deployment manifest. Run from the repository root:

```sh
git clone --single-branch --branch caatinga/195e5261 https://github.com/acg0606/lifeline-stellar.git
cd lifeline-stellar
npm ci
rustup toolchain install 1.91.1 --profile minimal --target wasm32v1-none
rustup override set 1.91.1
cargo test --locked --manifest-path contracts/recovery/Cargo.toml
npx --no-install ctg build recovery
EVIDENCE_DIR="$PWD/.local/payment-evidence" node scripts/payments/recovery-testnet.mjs
```

For the web application, run `npm run dev` or `npm run web:build`. The default page is the payment desk. `#vila` opens the private voting game.

| Requirement | Where to verify |
| --- | --- |
| Stellar asset and on-chain payments | [Soroban contract](contracts/recovery/src/lib.rs) and [testnet execution script](scripts/payments/recovery-testnet.mjs) |
| Failed payments and partial states | [Contract tests](contracts/recovery/src/test.rs) and [release receipts](evidence/payments/recovery-testnet.json) |
| Deployment and contract IDs | [Caatinga config](caatinga.config.ts) and [deployment artifact](evidence/payments/deployment.json) |
| Transaction costs | [Cost analysis](docs/payments/costs.md) and [Caatinga estimate output](evidence/payments/estimates.txt) |
| Compliance and risk assumptions | [Scope and trust model](docs/payments/risk.md) |
| Caatinga experience | [Friction log](FRICTION.md) |

The contract stores the registered address, target and cumulative paid amount for each bill. In ledger units, 10,000,000 stroops equal 1 XLM. Contributions above the remaining balance are rejected. The application reconciles the contract state after a submission. See [operations](docs/payments/operations.md) for the underlying commands.
