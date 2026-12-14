# Support Ticket Triage (n8n)

A support-ticket triage system I built in n8n, based on the kind of
operations work I did at Wolt: routing tickets to queues, SLA
deadlines, alerting leads on urgent cases.

## How it works

Three workflows:

1. **Main triage** — a webhook receives a ticket. The call must be
   signed (HMAC), otherwise it's rejected with 401. The ticket is
   validated and classified into a queue (fraud-review, billing,
   technical, account, general) with a priority and SLA deadline.
   Classification is keyword rules, with an optional AI step that can
   raise priority but never lower an urgent rules verdict. The ticket
   is saved to Postgres (Supabase) with an upsert, so sending the same
   ticket twice updates one row instead of creating duplicates.
   Urgent tickets post an alert to Slack. The caller gets a 202
   response with the routing decision.
2. **SLA watchdog** — runs every 15 minutes, checks open tickets, and
   posts to Slack when one is close to breaching its SLA.
3. **Error handler** — if the main workflow fails, this posts the
   failure to Slack.

The classification logic also lives in `src/triage.js` with unit
tests (`npm test`), so it can be tested outside n8n.

## What I verified live

- Signed urgent ticket: classified, saved, Slack alert, 202 response
- Same ticket sent again: still one row in the database
- Forged signature: 401, nothing saved, no alert
- Watchdog: escalated the urgent ticket as it neared SLA breach

## Running it yourself

Import the three files in `workflows/` into n8n, run `schema.sql`
on a Postgres database, and attach your own Postgres and Slack
credentials. Set your webhook secret in the Verify node. The AI
classification node is optional — without an API key it fails over
to the rules.
