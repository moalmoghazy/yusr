-- 2026-12-23: Yusr takes no share of donations. Under the associations law the company never collects
-- donation money; each gift goes to the partner association's own account and a case's goal is exactly
-- what the association asked for. Cases still open drop the 10% that 0003 added on top of their need.
-- Funded and closed cases keep their recorded fee (it is already in the books), and so does an open case
-- that has already raised more than its need (it is about to fund; staff settle it by hand).
UPDATE cases
SET goal_minor = goal_minor - platform_fee_minor,
    platform_fee_minor = 0
WHERE platform_fee_minor > 0
  AND status NOT IN ('funded', 'closed')
  AND raised_minor < goal_minor - platform_fee_minor;
