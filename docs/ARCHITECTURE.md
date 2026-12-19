# Multi-chain Market Engine architecture

## Current execution boundary

The application starts in paper/simulation mode. The virtual wallet engine operates only on in-memory or locally persisted fictitious balances. A virtual fill is not a blockchain transaction and must never be labelled as one.

## Modules

- `domain/virtual-wallet.ts`: virtual wallet and portfolio types.
- `engine/virtual-wallet-engine.ts`: deterministic paper fills with balance and inventory checks.
- `engine/cost-model.ts`: venue fee, slippage, network fee and priority-fee estimates.
- `adapters/dexscreener.ts`: public market data, read-only.
- `adapters/chain/read-only-provider.ts`: contract for future read-only balance and fee providers. It deliberately exposes no signing or broadcasting methods.

## Safe extension path

1. Implement and test read-only providers for each chain.
2. Validate token addresses, chain identity, balances and fee estimates.
3. Keep simulation and live market data visibly distinct.
4. Any future live trading adapter must be separately reviewed, explicitly enabled by the user, and enforce spending, slippage and loss limits.
5. Do not implement self-trading or coordinated wallet cycles intended to manufacture public volume. Multi-wallet simulation remains virtual and clearly labelled.

## Cost model

The cost model is an estimate, not a quote. Actual network and venue costs can change between estimation and execution. Slippage is modelled as a configurable adverse execution-price adjustment.
