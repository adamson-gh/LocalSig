-- (Dec 13, 2026) tie a sponsor sign-up to its PayPal subscription
ALTER TABLE sponsor_requests ADD COLUMN token_hash TEXT;
ALTER TABLE sponsor_requests ADD COLUMN paypal_sub TEXT;
