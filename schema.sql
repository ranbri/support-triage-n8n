CREATE TABLE IF NOT EXISTS tickets (
  ticket_id      TEXT PRIMARY KEY,
  channel        TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  queue          TEXT NOT NULL,
  priority       TEXT NOT NULL CHECK (priority IN ('normal','high','urgent')),
  status         TEXT NOT NULL DEFAULT 'open',
  received_at    TIMESTAMPTZ NOT NULL,
  sla_due_at     TIMESTAMPTZ NOT NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS tickets_open_sla_idx ON tickets (status, sla_due_at);
