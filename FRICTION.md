# Caatinga friction log

Observed on 26 November 2026 with the npm distribution of Caatinga 3.14.0, Stellar CLI 28.0.0 and Rust 1.91.1.

| Step | Observation | How the demo handles it |
| --- | --- | --- |
| Scaffold | The minimal scaffold configures a generic verifier and ships a placeholder embedded key. | Added the Lifeline voting circuit. Run `zk build main --embed-vk` before compiling the contract. |
| Development ceremony | Rebuilding the circuit generates different proving and verification keys. | Build once per testnet release, then generate the proof and the verifier WASM from that build. |
| Identity funding | In our proxied environment Stellar CLI printed a funding error while identity creation exited successfully. | Funded the public address through official Friendbot and confirmed the contract deployment on the public testnet. The CLI also needed an HTTPS transport compatible with the environment's proxy. |
| Receipt capture | A read-only result can be returned by simulation. Our rejection paths deliberately return a structured result without a storage write. | The testnet test explicitly uses `--send yes`, queries each transaction by its hash, and verifies the tally after each attempt. |
| Reproduction | A checkout with an existing deployment artifact can skip deployment. | The reproduction guide uses a funded user-owned identity and `--force` to create a new testnet instance for each rebuilt key. |

## Household lists and browser proofs · December 2026

The original browser demo and the archived CLI proof used different development ceremonies. Changing the Soroban interface from two destinations to a list required rebuilding the verifier while keeping the key that matches the browser's published proving assets. The new build script derives the verification key from the distributed proving key, checks it against the browser key, then compiles the expanded contract API. Old invitation links keep their original verifier.

The verification workflow checks all tally positions after each call. An invocation that returns a logical rejection can still be a successful Stellar transaction. The receipt records both finality and the returned contract status so a judge can distinguish an accepted vote from a finalized rejection.

## Recovery Payments · separate GrantFox track

* **Asset identity is network-specific.** The demo derives the native asset contract using the Stellar Testnet passphrase and checks it against the instance. A mainnet asset address is unsuitable for the testnet exercise.
* **What the estimator covers.** The installed Caatinga 3.14.0 CLI offers `ctg estimate deploy` and `ctg estimate verify`. The latter estimates ZK verification. For ordinary recovery payments the reproduction uses Stellar transaction metadata for charges and records Caatinga’s deploy estimate separately.
* **Deploying a second Soroban contract.** The same configuration declares the original ZK verifier and the new recovery contract. Recovery uses a separate WASM and constructor arguments (admin and native asset). A fresh deploy needs a funded test identity and a matching built artifact.
