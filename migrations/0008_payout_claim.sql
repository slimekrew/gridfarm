-- A payout being submitted to GKAS is claimed with `sending_at` before the
-- outbound call, so cancel/reject/manual-send cannot race the in-flight relay
-- request and release the hold while the gateway may still pay out.
ALTER TABLE withdrawals ADD COLUMN sending_at INTEGER;
