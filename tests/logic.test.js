const test = require("node:test");
const assert = require("node:assert/strict");
const L = require("../js/logic.js");

const tx = [
  { type: "income", amount: 1000, category: "salary", date: "2026-12-01T10:00:00Z" },
  { type: "expense", amount: 40.5, category: "food", date: "2026-12-03T10:00:00Z" },
  { type: "expense", amount: 9.5, category: "food", date: "2026-11-20T10:00:00Z" },
  { type: "expense", amount: 100, category: "bills", date: "2026-12-10T10:00:00Z" },
];
test("totals", () => assert.deepEqual(L.totals(tx), { income: 1000, expense: 150, balance: 850 }));
test("totals of empty list", () => assert.deepEqual(L.totals([]), { income: 0, expense: 0, balance: 0 }));
test("monthlySeries covers n months, oldest first, across a year boundary", () => {
  const s = L.monthlySeries(tx, new Date(2026, 11, 15), 3);
  assert.deepEqual(s.map((x) => x.key), ["2026-10", "2026-11", "2026-12"]);
  assert.equal(s[2].income, 1000);
  assert.equal(s[2].expense, 140.5);
  assert.equal(s[1].expense, 9.5);
  assert.equal(s[0].income + s[0].expense, 0);
  const wrap = L.monthlySeries([], new Date(2026, 0, 5), 3).map((x) => x.key);
  assert.deepEqual(wrap, ["2025-11", "2025-12", "2026-01"]);
});
test("categoryBreakdown sorts descending", () => {
  assert.deepEqual(L.categoryBreakdown(tx, "expense"), [
    { category: "bills", total: 100 },
    { category: "food", total: 50 },
  ]);
});
test("timeAgo", () => {
  const now = new Date("2026-12-17T12:00:00Z");
  assert.equal(L.timeAgo("2026-12-17T11:59:30Z", now), "just now");
  assert.equal(L.timeAgo("2026-12-17T11:30:00Z", now), "30 min ago");
  assert.equal(L.timeAgo("2026-12-17T09:00:00Z", now), "3 h ago");
  assert.equal(L.timeAgo("2026-12-14T12:00:00Z", now), "3 d ago");
});
test("escapeHtml", () => assert.equal(L.escapeHtml('<b onclick="x">'), "&lt;b onclick=&quot;x&quot;&gt;"));
