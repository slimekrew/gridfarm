-- GKAS Pay-Out tracking for affiliate withdrawals. Mirrors the payout claim
-- columns on `withdrawals` so an in-flight or gateway-submitted payout cannot
-- be cancelled or manually settled twice.

ALTER TABLE affiliate_withdrawals ADD COLUMN provider_order_no TEXT;
ALTER TABLE affiliate_withdrawals ADD COLUMN sending_at INTEGER;
ALTER TABLE affiliate_withdrawals ADD COLUMN payout_error TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_affiliate_withdrawals_provider
	ON affiliate_withdrawals(provider_order_no)
	WHERE provider_order_no IS NOT NULL;
