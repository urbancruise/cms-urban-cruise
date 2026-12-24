ALTER TABLE quick_call_requests
  ADD COLUMN coupon_code VARCHAR(24) NULL AFTER city,
  ADD UNIQUE INDEX uq_quick_call_requests_coupon_code (coupon_code);
