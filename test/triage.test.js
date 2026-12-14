const { test } = require('node:test');
const assert = require('node:assert');
const { triage, slaBreaches, dailyDigest, mergeClassification } = require('../src/triage');

const NOW = new Date('2026-12-14T12:00:00Z');
const base = { channel: 'chat', customer_email: 'a@example.com' };

test('fraud ticket -> urgent, 15m SLA, lead alert', () => {
  const r = triage({ ...base, ticket_id: 'T1', subject: 'Unauthorized charge', message: 'possible fraud' }, NOW);
  assert.equal(r.queue, 'fraud-review'); assert.equal(r.priority, 'urgent');
  assert.equal(r.sla_minutes, 15); assert.equal(r.alert_lead, true);
  assert.equal(r.sla_due_at, '2026-12-14T12:15:00.000Z');
});
test('billing and technical routing', () => {
  assert.equal(triage({ ...base, ticket_id: 'T2', subject: 'Refund', message: 'charged twice' }, NOW).queue, 'billing');
  assert.equal(triage({ ...base, ticket_id: 'T3', subject: 'Crash', message: 'login error' }, NOW).queue, 'technical');
});
test('invalid payload is rejected with errors', () => {
  const r = triage({ ticket_id: 'T4', subject: 'Hi', message: 'x', channel: 'email', customer_email: 'nope' }, NOW);
  assert.equal(r.valid, false); assert.ok(r.errors.includes('invalid customer_email'));
});
test('AI cannot downgrade a rules-urgent ticket', () => {
  const merged = mergeClassification(
    { queue: 'fraud-review', priority: 'urgent', slaMinutes: 15 },
    { queue: 'general', priority: 'normal' });
  assert.equal(merged.priority, 'urgent');
});
test('AI can raise priority over rules', () => {
  const r = triage({ ...base, ticket_id: 'T5', subject: 'Question', message: 'about my plan' }, NOW,
    { queue: 'billing', priority: 'high', slaMinutes: 60 });
  assert.equal(r.queue, 'billing'); assert.equal(r.matched_by, 'ai');
});
test('watchdog flags breaching tickets only', () => {
  const tickets = [
    { ticket_id: 'A', status: 'open', sla_due_at: '2026-12-14T12:05:00Z' },
    { ticket_id: 'B', status: 'open', sla_due_at: '2026-12-14T18:00:00Z' },
    { ticket_id: 'C', status: 'closed', sla_due_at: '2026-12-14T11:00:00Z' },
  ];
  const out = slaBreaches(tickets, NOW);
  assert.deepEqual(out.map(t => t.ticket_id), ['A']);
});
test('digest aggregates queues and breaches', () => {
  const d = dailyDigest([
    { queue: 'billing', priority: 'high', status: 'closed', sla_due_at: '2026-12-14T10:00:00Z' },
    { queue: 'billing', priority: 'normal', status: 'open', sla_due_at: '2020-01-01T00:00:00Z' },
  ]);
  assert.equal(d.total, 2); assert.equal(d.byQueue.billing, 2); assert.equal(d.breached, 1);
});
