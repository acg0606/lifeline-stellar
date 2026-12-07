# Transaction costs · Stellar Testnet

This release used Caatinga 3.14.0 and Stellar CLI 28.0.0. Values below are in stroops (10,000,000 stroops = 1 test XLM). The transfer principal is separate from the network fee. The sending account covered the fee.

| Operation in the recorded run | Estimate, stroops | Charged, stroops | Estimate source |
| --- | ---: | ---: | --- |
| Upload recovery WASM once | — | 9,833,844 | Recorded separately |
| Deploy contract instance with existing WASM | 134,648,425 | 117,081,956 | Caatinga CLI |
| Open one bill | — | 630,131 | Same charge for each of two bills |
| Pay 1 XLM into a 3 XLM target | 13,904 | 8,988 | Stellar RPC preflight |
| Pay remaining 2 XLM | 13,904 | 8,988 | Stellar RPC preflight |
| Simulate an overpayment; no transaction sent | — | 0 | Balances checked before and after |

For deployment, run `npx ctg estimate deploy recovery --network testnet --source "$ADMIN_ALIAS"` after uploading the WASM. The estimate comprised 100 stroops inclusion and 134,648,325 stroops resource fees. The recorded instance creation cost 11.7081956 test XLM, 1.7566469 below the estimate. A first deployment may also have to pay the code-upload fee.

For each payment, the script uses Stellar RPC simulation’s minimum resource fee plus the selected 100-stroop base fee. Each actual payment cost 0.0008988 test XLM. The two transfers delivered exactly 3 XLM to the recipient while the donor paid a further 0.0017976 XLM across both transactions. Re-running the demo may produce different charges as ledger state and resource pricing change.

[Raw Caatinga output](../../evidence/payments/estimates.txt) · [Payment receipts and balance snapshots](../../evidence/payments/recovery-testnet.json) · [Deployment artifact](../../evidence/payments/deployment.json)
