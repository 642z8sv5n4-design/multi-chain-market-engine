# Cost-aware execution design

This module is a decision helper only. It does not connect to a wallet, create signed transactions, or submit orders.

## Before any legitimate order
1. Fetch independent quotes from supported venues/routes.
2. Pass the quotes to `chooseLowestCostRoute`.
3. Rank by estimated net output after venue, slippage, network, and priority costs.
4. Refuse the order when total estimated costs exceed the configured percentage.
5. Skip dust-sized orders when fixed network fees consume too much of the notional.
6. Use no priority fee by default; only consider a non-zero priority fee when a user-configured urgency policy justifies it and the resulting total remains under the cost cap.

## Important limits
- A quote is an estimate, not a guarantee. Final execution can differ because of price movement, congestion, pool state, and route changes.
- The current web simulator remains paper-only. The helper does not place or broadcast transactions.
- Route ranking must be based on fresh, independently fetched quotes. Do not compare stale or incomparable quotes.
- Never split, repeat, or route orders to manufacture public volume. This design is for genuine trading decisions only.
