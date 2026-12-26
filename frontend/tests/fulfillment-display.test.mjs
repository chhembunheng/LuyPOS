import test from "node:test";
import assert from "node:assert/strict";
import { preparationTickets } from "../src/features/fulfillment/types.ts";

const now = Date.parse("2026-12-22T12:30:00Z");
const line = (id, orderId, stationId, status, orderedAt) => ({
  id, orderId, stationId, status, orderedAt, preparationMinutes: 15,
  number: `O-${orderId}`, tableNumber: "T1", name: "Latte", nameKh: null,
  quantity: 1, variant: null, notes: null, modifiers: [], preparingAt: null,
});

test("preparation tickets stay grouped by order and station and prioritize delayed tickets", () => {
  const items = [
    line(1, 10, 1, "CONFIRMED", "2026-12-22T12:20:00Z"),
    line(2, 10, 1, "PREPARING", "2026-12-22T12:20:00Z"),
    line(3, 10, 2, "READY", "2026-12-22T12:20:00Z"),
    line(4, 11, 1, "CONFIRMED", "2026-12-22T12:00:00Z"),
  ];
  const tickets = preparationTickets(items, "", now);
  assert.equal(tickets.length, 3);
  assert.deepEqual(tickets.map(ticket => [ticket.key, ticket.status, ticket.late]), [
    ["11/1", "CONFIRMED", true], ["10/1", "PREPARING", false], ["10/2", "READY", false],
  ]);
  assert.equal(tickets[1].lines.length, 2);
  assert.deepEqual(preparationTickets(items, "2", now).map(ticket => ticket.key), ["10/2"]);
});

test("a partially completed ticket stays in preparing until all items are ready", () => {
  const items = [
    line(1, 10, 1, "READY", "2026-12-22T12:00:00Z"),
    line(2, 10, 1, "CONFIRMED", "2026-12-22T12:00:00Z"),
  ];
  const [ticket] = preparationTickets(items, "", now);
  assert.equal(ticket.status, "PREPARING");
  assert.equal(ticket.late, true);
  const [ready] = preparationTickets(items.map(item => ({ ...item, status: "READY" })), "", now);
  assert.equal(ready.status, "READY");
  assert.equal(ready.late, false);
});
