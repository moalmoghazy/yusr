-- «ساهم معنا في يُسر»: Yusr takes nothing from donations, which go straight to each association's own
-- account. The company is kept running by optional contributions: a separate payment to the company's
-- own merchant account, with its own receipt series (YSC-…). A contribution is not a donation and not
-- zakat: it never touches a case, the donations table or the donations ledger.
CREATE TABLE contributions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users (id),
  idempotency_key text NOT NULL UNIQUE,
  request_hash text NOT NULL,
  receipt_no text NOT NULL UNIQUE CHECK (receipt_no ~ '^YSC-[0-9]{4}-[0-9]{6,}$'),
  currency currency NOT NULL CHECK (currency = 'EGP'),
  amount_minor bigint NOT NULL CHECK (amount_minor BETWEEN 1000 AND 5000000),
  method payment_method NOT NULL CHECK (method IN ('card', 'vodafone_cash')),
  provider payment_provider NOT NULL,
  provider_ref text,
  provider_order_ref text,
  fee_minor bigint CHECK (fee_minor IS NULL OR fee_minor >= 0),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'succeeded', 'failed', 'expired')),
  locale text NOT NULL DEFAULT 'ar' CHECK (locale IN ('ar', 'en')),
  channel text NOT NULL DEFAULT 'mobile' CHECK (channel IN ('web', 'mobile', 'admin')),
  expires_at timestamptz NOT NULL,
  succeeded_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (status <> 'succeeded' OR succeeded_at IS NOT NULL)
);

CREATE INDEX contributions_status_idx ON contributions (status, succeeded_at DESC);
CREATE INDEX contributions_user_idx ON contributions (user_id, created_at DESC) WHERE user_id IS NOT NULL;
CREATE UNIQUE INDEX contributions_order_idx ON contributions (provider, provider_order_ref) WHERE provider_order_ref IS NOT NULL;

CREATE TABLE contribution_counters (
  year smallint PRIMARY KEY,
  last_value integer NOT NULL DEFAULT 0
);
