(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.VaultLogic = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  function monthKey(iso) { return String(iso).slice(0, 7); }
  function totals(list) {
    var income = 0, expense = 0;
    list.forEach(function (t) { if (t.type === "income") income += t.amount; else expense += t.amount; });
    return { income: income, expense: expense, balance: income - expense };
  }
  // Last n calendar months (oldest first) ending at `now`, with income/expense sums.
  function monthlySeries(list, now, n) {
    var out = [], y = now.getFullYear(), m = now.getMonth();
    for (var i = n - 1; i >= 0; i--) {
      var d = new Date(y, m - i, 1);
      var key = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
      var sums = totals(list.filter(function (t) { return monthKey(t.date) === key; }));
      out.push({ key: key, label: d.toLocaleString("en", { month: "short" }), income: sums.income, expense: sums.expense });
    }
    return out;
  }
  function categoryBreakdown(list, type) {
    var map = {};
    list.filter(function (t) { return t.type === type; }).forEach(function (t) { map[t.category] = (map[t.category] || 0) + t.amount; });
    return Object.keys(map).map(function (k) { return { category: k, total: map[k] }; }).sort(function (a, b) { return b.total - a.total; });
  }
  function timeAgo(iso, now) {
    var s = Math.max(0, Math.floor((now - new Date(iso)) / 1000));
    if (s < 60) return "just now";
    var m = Math.floor(s / 60); if (m < 60) return m + " min ago";
    var h = Math.floor(m / 60); if (h < 24) return h + " h ago";
    var d = Math.floor(h / 24); if (d < 30) return d + " d ago";
    return new Date(iso).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" });
  }
  function escapeHtml(v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  return { monthKey: monthKey, totals: totals, monthlySeries: monthlySeries, categoryBreakdown: categoryBreakdown, timeAgo: timeAgo, escapeHtml: escapeHtml };
});
