# Open and fund a household bill on Stellar Testnet

Use an instance you control, the public testnet account of your intended creditor and a funded donor who authorizes the contribution. The contract keeps one immutable creditor and target per bill. It transfers XLM directly to that creditor. The separate ZK voting contract can help the household choose which bill to fund.

## Deploy your instance

Use a fresh checkout with Node.js 22 or later, Rust 1.91.1, the `wasm32v1-none` target and Stellar CLI 28.0.0. Run these commands from the repository root. Replace the two alias values with your own funded Stellar CLI testnet identities. Replace the creditor value with the full public key of an active testnet account. Use a different address for the donor and creditor.

```bash
ADMIN_ALIAS=my-testnet-admin
DONOR_ALIAS=my-testnet-donor
CREDITOR_ADDRESS='REPLACE_WITH_YOUR_CREDITOR_PUBLIC_KEY'
BILL_ID=1

npm ci
rustup target add wasm32v1-none --toolchain 1.91.1
export RUSTUP_TOOLCHAIN=1.91.1
export RECOVERY_ADMIN="$(stellar keys public-key "$ADMIN_ALIAS")"
export RECOVERY_ASSET="$(stellar contract id asset --asset native --network testnet)"
DONOR_ADDRESS="$(stellar keys public-key "$DONOR_ALIAS")"

npx ctg build recovery
npx ctg deploy recovery --network testnet --source "$ADMIN_ALIAS" --force --no-generate
npx ctg read recovery.asset --network testnet --no-resolve-aliases --source "$ADMIN_ALIAS"
```

The asset read must match `RECOVERY_ASSET`. Caatinga records your new instance ID in `caatinga.artifacts.json` under `networks.testnet.contracts.recovery.contractId`. Keep that file for subsequent commands. When returning to an existing deployment, skip the deployment block and use its saved artifact and aliases.

## Register the bill and make a contribution

The amounts below are in stroops, with 10,000,000 stroops per XLM. This example sets a target of 2 test XLM and contributes 0.5 test XLM. Pick an unused unsigned 32-bit bill ID for each bill on this instance. The double dash passes the named arguments to the contract method.

```bash
npx ctg invoke recovery.open_bill --network testnet --no-resolve-aliases --source "$ADMIN_ALIAS" -- \
  --id "$BILL_ID" --recipient "$CREDITOR_ADDRESS" --goal 20000000

npx ctg read recovery.bill --network testnet --no-resolve-aliases --source "$DONOR_ALIAS" -- --id "$BILL_ID"
```

Check the returned `recipient`, `goal` and `paid` before signing. The donor's source identity must match the donor address passed to `pay`.

```bash
npx ctg invoke recovery.pay --network testnet --no-resolve-aliases --source "$DONOR_ALIAS" -- \
  --donor "$DONOR_ADDRESS" --id "$BILL_ID" --amount 5000000

npx ctg read recovery.bill --network testnet --no-resolve-aliases --source "$DONOR_ALIAS" -- --id "$BILL_ID"
```

For this first contribution, `pay` returns the cumulative amount `5000000`. The bill read should show `paid = 5000000`, `goal = 20000000` and the original recipient. Another authorized contribution of exactly `15000000` stroops would complete the bill. An amount above the remaining balance, a self-payment or an unfunded transfer leaves progress unchanged. Testnet transaction fees are separate from the payment amount. If an invocation times out, look up its transaction hash on the testnet and read the bill before submitting another payment.
