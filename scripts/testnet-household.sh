#!/usr/bin/env bash
# Run only in an ephemeral checkout. The CLI updates its local deployment manifest.
set -euo pipefail
: "${CAATINGA_SOURCE:?testnet identity alias required}"
: "${EVIDENCE_DIR:?destination for public receipt files required}"

mkdir -p .artifacts/zk/main/main_js contracts/verifier/target/wasm32v1-none/release "$EVIDENCE_DIR"
cp public/kit/vote.wasm .artifacts/zk/main/main_js/main.wasm
cp app/game/key.json .artifacts/zk/main/verification_key.json
cp public/kit/verifier-v2.wasm contracts/verifier/target/wasm32v1-none/release/verifier.wasm

npm run fixture
npx --no-install snarkjs groth16 fullprove circuits/input.json public/kit/vote.wasm public/kit/vote.zkey .artifacts/zk/main/proof.json .artifacts/zk/main/public.json
npm run test:proof

stellar keys generate "$CAATINGA_SOURCE" --network testnet
address=$(stellar keys address "$CAATINGA_SOURCE")
# An existing funded identity is sufficient even if Friendbot's response is lost.
if ! curl -fsS "https://horizon-testnet.stellar.org/accounts/$address" -o /dev/null; then
  curl -fsS --retry 2 "https://friendbot.stellar.org/?addr=$address" -o /dev/null ||
    curl -fsS --retry 4 --retry-all-errors "https://horizon-testnet.stellar.org/accounts/$address" -o /dev/null
fi
npx --no-install ctg deploy verifier --network testnet --source "$CAATINGA_SOURCE" --force --no-generate
expected=$(sha256sum public/kit/verifier-v2.wasm | cut -d' ' -f1)
actual=$(jq -r '.networks.testnet.contracts.verifier.wasmHash' caatinga.artifacts.json)
test "$actual" = "$expected"

npm run demo:testnet
node scripts/export-ballot.mjs
cycle=$(jq -r .cycle .local/round.json)
[[ "$cycle" =~ ^[0-9]+$ ]]
cp "evidence/$cycle.json" "$EVIDENCE_DIR/"
cp "evidence/ballot-$cycle.json" "$EVIDENCE_DIR/"
cp caatinga.artifacts.json "$EVIDENCE_DIR/deployment-$cycle.json"
