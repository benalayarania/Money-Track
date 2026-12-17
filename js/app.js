(function () {
  "use strict";
  var L = window.VaultLogic;
  var CATEGORIES = {
    expense: [
      { id: "food", name: "Food", mark: "Fd", color: "#fb7185" },
      { id: "transport", name: "Transport", mark: "Tr", color: "#38bdf8" },
      { id: "housing", name: "Housing", mark: "Ho", color: "#8b5cf6" },
      { id: "shopping", name: "Shopping", mark: "Sh", color: "#ec4899" },
      { id: "bills", name: "Bills", mark: "Bi", color: "#d97706" },
      { id: "health", name: "Health", mark: "He", color: "#10b981" },
      { id: "entertain", name: "Fun", mark: "En", color: "#6366f1" },
      { id: "other", name: "Other", mark: "Ot", color: "#64748b" }
    ],
    income: [
      { id: "salary", name: "Salary", mark: "Sa", color: "#10b981" },
      { id: "freelance", name: "Freelance", mark: "Fr", color: "#d97706" },
      { id: "gift", name: "Gift", mark: "Gi", color: "#ec4899" },
      { id: "other_in", name: "Other", mark: "Ot", color: "#64748b" }
    ]
  };
  var $ = function (id) { return document.getElementById(id); };
  var e = L.escapeHtml;
  var fmt = function (n) { return "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };

  var type = "expense", selected = CATEGORIES.expense[0].id, transactions = [];
  try {
    var saved = JSON.parse(localStorage.getItem("vault_transactions") || "[]");
    if (Array.isArray(saved)) transactions = saved.filter(function (t) { return t && typeof t.amount === "number" && t.date; });
  } catch (err) { transactions = []; }
  function save() { try { localStorage.setItem("vault_transactions", JSON.stringify(transactions)); } catch (err) { /* private mode */ } }
  function cat(t, id) { var l = CATEGORIES[t]; return l.filter(function (c) { return c.id === id; })[0] || l[l.length - 1]; }

  /* theme */
  var themeBtn = $("themeToggle");
  function applyTheme(t) {
    document.documentElement.setAttribute("data-theme", t);
    themeBtn.setAttribute("aria-pressed", t === "dark" ? "true" : "false");
    try { localStorage.setItem("vault_theme", t); } catch (err) { /* ignore */ }
  }
  var savedTheme = null; try { savedTheme = localStorage.getItem("vault_theme"); } catch (err) { /* ignore */ }
  applyTheme(savedTheme || (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
  themeBtn.addEventListener("click", function () { applyTheme(document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark"); });

  /* category tiles */
  function renderCats() {
    $("catGrid").innerHTML = CATEGORIES[type].map(function (c) {
      return '<button type="button" class="cat" role="radio" aria-checked="' + (c.id === selected) + '" data-id="' + c.id + '"><span class="badge" style="background:' + c.color + '" aria-hidden="true">' + c.mark + "</span>" + e(c.name) + "</button>";
    }).join("");
  }
  $("catGrid").addEventListener("click", function (ev) {
    var b = ev.target.closest(".cat"); if (!b) return;
    selected = b.dataset.id; renderCats();
  });
  function setType(t) {
    type = t; selected = CATEGORIES[t][0].id;
    $("typeExpense").setAttribute("aria-pressed", t === "expense");
    $("typeIncome").setAttribute("aria-pressed", t === "income");
    renderCats();
  }
  $("typeExpense").addEventListener("click", function () { setType("expense"); });
  $("typeIncome").addEventListener("click", function () { setType("income"); });

  /* add */
  $("txForm").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var name = $("txName").value.trim(), amount = parseFloat($("txAmount").value), err = $("formErr");
    err.textContent = "";
    if (!name) { err.textContent = "Please add a short description."; $("txName").focus(); return; }
    if (!isFinite(amount) || amount <= 0) { err.textContent = "Enter an amount greater than 0."; $("txAmount").focus(); return; }
    transactions.unshift({ id: Date.now(), type: type, name: name, amount: Math.round(amount * 100) / 100, category: selected, date: new Date().toISOString() });
    $("txName").value = ""; $("txAmount").value = "";
    save(); render();
  });

  /* delete */
  $("txList").addEventListener("click", function (ev) {
    var b = ev.target.closest(".del"); if (!b) return;
    transactions = transactions.filter(function (t) { return String(t.id) !== b.dataset.id; });
    save(); render();
  });

  function txItem(t, withDelete) {
    var c = cat(t.type, t.category), pos = t.type === "income";
    return '<li><span class="badge" style="background:' + c.color + '" aria-hidden="true">' + c.mark + '</span><span class="meta"><strong>' + e(t.name) + "</strong><small>" + e(c.name) + " · " + L.timeAgo(t.date, new Date()) + '</small></span><span class="amt ' + (pos ? "pos" : "neg") + '">' + (pos ? "+" : "−") + fmt(t.amount) + "</span>" +
      (withDelete ? '<button class="del" type="button" data-id="' + t.id + '" aria-label="Delete ' + e(t.name) + '">×</button>' : "") + "</li>";
  }

  function render() {
    var now = new Date();
    $("todayLabel").textContent = now.toLocaleDateString("en", { weekday: "short", day: "numeric", month: "short" });
    var series = L.monthlySeries(transactions, now, 6), cur = series[5], prev = series[4];
    $("monthSpend").textContent = fmt(cur.expense);
    $("monthDelta").textContent = prev.expense > 0 ? Math.abs(Math.round((cur.expense - prev.expense) / prev.expense * 100)) + "% " + (cur.expense <= prev.expense ? "below" : "above") + " last month" : "No spending recorded last month";
    $("balance").textContent = fmt(L.totals(transactions).balance);
    $("txList").innerHTML = transactions.length ? transactions.slice(0, 6).map(function (t) { return txItem(t, true); }).join("") : '<li class="empty">No transactions yet. Add one on the next screen.</li>';
    $("curIncome").textContent = fmt(cur.income); $("curExpense").textContent = fmt(cur.expense);

    var max = Math.max.apply(null, series.map(function (s) { return Math.max(s.income, s.expense); }).concat([1]));
    $("chart").innerHTML = series.map(function (s, i) {
      return '<div class="col"><div class="pair"><span class="bar-in" style="height:' + (s.income / max * 100) + "%;animation-delay:" + i * 60 + 'ms"></span><span class="bar-ex" style="height:' + (s.expense / max * 100) + "%;animation-delay:" + (i * 60 + 40) + 'ms"></span></div><small>' + s.label + "</small></div>";
    }).join("");
    $("chart").setAttribute("aria-label", "Monthly income and expenses, last six months: " + series.map(function (s) { return s.label + " income " + fmt(s.income) + ", expenses " + fmt(s.expense); }).join("; "));

    var monthTx = transactions.filter(function (t) { return L.monthKey(t.date) === cur.key; });
    var br = L.categoryBreakdown(monthTx, "expense"), top = br.length ? br[0].total : 1;
    $("breakdown").innerHTML = br.length ? br.map(function (b) {
      var c = cat("expense", b.category);
      return "<li><span>" + e(c.name) + "</span><strong>" + fmt(b.total) + '</strong><span class="track"><span class="fill" style="width:' + (b.total / top * 100) + "%;background:" + c.color + '"></span></span></li>';
    }).join("") : '<li class="empty">No spending this month.</li>';
  }

  setType("expense");
  render();
})();
