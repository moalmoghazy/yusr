-- 2026-12-23: direct routing. Yusr never collects donation money: the gateway pays each gift straight into
-- the partner association's own bank account. Associations give that account (and their fundraising permit,
-- if they have one) when they apply; staff enter the confirmed account on the registry entry. Staff only.
-- IBANs are stored upper case without spaces (checked with mod 97 in the API, @yusr/core isValidIban).
ALTER TABLE partner_applications
  ADD COLUMN bank_name text CHECK (bank_name IS NULL OR char_length(btrim(bank_name)) BETWEEN 2 AND 80),
  ADD COLUMN account_holder text CHECK (account_holder IS NULL OR char_length(btrim(account_holder)) BETWEEN 3 AND 120),
  ADD COLUMN iban text CHECK (iban IS NULL OR iban ~ '^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$'),
  ADD COLUMN fundraising_permit text CHECK (fundraising_permit IS NULL OR char_length(btrim(fundraising_permit)) BETWEEN 1 AND 60),
  -- Requests from before this change have no account; every new one has all three parts.
  ADD CONSTRAINT partner_applications_bank_complete CHECK ((bank_name IS NULL) = (account_holder IS NULL) AND (bank_name IS NULL) = (iban IS NULL));

ALTER TABLE partners
  ADD COLUMN bank_name text CHECK (bank_name IS NULL OR char_length(btrim(bank_name)) BETWEEN 2 AND 80),
  ADD COLUMN account_holder text CHECK (account_holder IS NULL OR char_length(btrim(account_holder)) BETWEEN 3 AND 120),
  ADD COLUMN iban text CHECK (iban IS NULL OR iban ~ '^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$'),
  ADD CONSTRAINT partners_bank_complete CHECK ((bank_name IS NULL) = (account_holder IS NULL) AND (bank_name IS NULL) = (iban IS NULL));
