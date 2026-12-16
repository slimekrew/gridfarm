-- Track when an order was last reconciled against GKAS GET /order, so
-- return-triggered checks and the scheduled sweep do not hammer the relay.

ALTER TABLE payment_orders ADD COLUMN last_checked_at INTEGER;
