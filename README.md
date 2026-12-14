# Support Ticket Triage — n8n system

Production-shaped support triage built from real support-operations
experience (queue routing, SLA discipline, fraud escalation, lead
alerting), implemented as three n8n workflows plus a tested logic core.

## Architecture

**01-main-triage-v2** — signed webhook intake (HMAC-SHA256 over raw
body, timing-safe compare) -> deterministic validation + keyword
classification -> Claude AI classification merged under a safety rule
(AI may raise priority, never lower a rules-urgent ticket; AI failure
falls back to rules) -> idempotent Postgres upsert
(`ON CONFLICT ticket_id`, redelivered webhooks update, never duplicate)
-> urgent tickets alert Slack, caller gets 202 with the routing
decision, invalid payloads get 400 with errors.

**02-sla-watchdog** — every 15 minutes: open tickets from Postgres,
flag those within 10 minutes of SLA breach, escalate to Slack.

**03-error-handler** — error trigger -> Slack failure alert with
workflow name, failing node, and error message. Set as the Error
Workflow in the main workflow's settings.

**src/triage.js + test/** — the classification/SLA/digest logic as a
plain module with 7 unit tests (`npm test`), CI via GitHub Actions.
The n8n Code nodes run the same logic; the module is what makes it
testable outside the canvas.

## Honest status

- Logic core: implemented and unit-tested (7/7 passing), CI on push.
- v2 executed live in n8n Cloud against Supabase Postgres and Slack,
  all three workflows published. Verified live: signed urgent ticket
  classified/persisted/alerted with 202 response; duplicate ticket
  updated one row (idempotent); forged signature rejected with 401
  and nothing persisted; SLA watchdog escalated the breaching ticket.
- AI node runs with On Error: Continue; without an Anthropic key the
  rules fallback carries classification (by design).
- To run it yourself attach your own credentials in n8n: Postgres
  (run schema.sql first), Slack, optional Anthropic API key, and set
  the webhook secret in the Verify node. No secrets in this repo.

## Design decisions worth asking about

- Why rules *and* AI? Rules are the safety floor for fraud/urgent;
  AI adds nuance. The merge rule prevents a model downgrade.
- Why upsert? Webhook senders retry; intake must be idempotent.
- Why a watchdog separate from intake? SLA breach is a time problem,
  not an event problem.
