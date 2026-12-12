// EcoCart Integrated Features: Comparison, Alternatives, Monthly Summary, Admin Monitoring

(function () {
  const toolTabs = [
    { btn: "tool-tab-compare", panel: "tool-panel-compare" },
    { btn: "tool-tab-alt", panel: "tool-panel-alt" },
    { btn: "tool-tab-history", panel: "tool-panel-history" },
    { btn: "tool-tab-monthly", panel: "tool-panel-monthly" },
    { btn: "tool-tab-monitoring", panel: "tool-panel-monitoring" },
  ];

  toolTabs.forEach(({ btn, panel }) => {
    const btnEl = document.getElementById(btn);
    if (!btnEl) return;
    btnEl.addEventListener("click", () => {
      toolTabs.forEach((t) => {
        const b = document.getElementById(t.btn);
        const p = document.getElementById(t.panel);
        if (b) b.classList.toggle("active", t.btn === btn);
        if (p) p.hidden = t.panel !== panel;
      });
    });
  });

  async function populateProductSelectors() {
    try {
      const res = await fetch("/api/products");
      if (!res.ok) return;
      const data = await res.json();
      const products = data.products || [];
      ["compare-prod-1", "compare-prod-2", "compare-prod-3", "alt-prod-select"].forEach((id, idx) => {
        const sel = document.getElementById(id);
        if (!sel) return;
        sel.innerHTML = "";
        if (id === "compare-prod-3") {
          const noneOpt = document.createElement("option");
          noneOpt.value = "";
          noneOpt.textContent = "-- None (2 products) --";
          sel.appendChild(noneOpt);
        }
        products.forEach((p, pIdx) => {
          const opt = document.createElement("option");
          opt.value = p.product_id;
          opt.textContent = `${p.product_id} - ${p.product_name} (${p.total_kg_co2e} kg CO2e)`;
          if (idx === 1 && pIdx === 1) opt.selected = true;
          sel.appendChild(opt);
        });
      });
    } catch {
      // Ignore if offline
    }
  }

  // Feature 2: Product Comparison
  const btnCompare = document.getElementById("btn-compare-products");
  if (btnCompare) {
    btnCompare.addEventListener("click", async () => {
      const p1 = document.getElementById("compare-prod-1").value;
      const p2 = document.getElementById("compare-prod-2").value;
      const p3 = document.getElementById("compare-prod-3")?.value || "";
      const productIds = [p1, p2, p3].filter(Boolean);
      const errEl = document.getElementById("compare-error");
      const resEl = document.getElementById("compare-result");

      errEl.hidden = true;
      resEl.hidden = true;

      try {
        const res = await fetch("/api/products/compare", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ product_ids: productIds }),
        });
        const data = await res.json();
        if (!res.ok) {
          errEl.textContent = data.error || "Comparison failed.";
          errEl.hidden = false;
          return;
        }
        document.getElementById("compare-summary").textContent = data.summary;
        const rows = data.products
          .map(
            (p) => `
            <tr style="${p.product_id === data.lowest_product_id ? "background:#e6f4ec;font-weight:600;" : ""}">
              <td>${p.product_name} (${p.product_id})</td>
              <td>${p.category}</td>
              <td>${p.material}</td>
              <td>${p.weight_kg} kg</td>
              <td>${p.manufacturing_emissions_kg}</td>
              <td>${p.transport_emissions_kg}</td>
              <td>${p.total_kg_co2e} kg CO2e</td>
            </tr>`
          )
          .join("");
        document.getElementById("compare-table-wrap").innerHTML = `
          <table style="width:100%;border-collapse:collapse;font-size:0.88rem;">
            <thead>
              <tr style="text-align:left;border-bottom:1px solid #d8e5dd;">
                <th>Product</th><th>Category</th><th>Material</th><th>Weight</th><th>Mfg</th><th>Trans</th><th>Total</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>`;
        resEl.hidden = false;
      } catch {
        errEl.textContent = "Network error while comparing products.";
        errEl.hidden = false;
      }
    });
  }

  // Feature 3: Eco-Friendly Alternatives
  const btnAlt = document.getElementById("btn-find-alt");
  if (btnAlt) {
    btnAlt.addEventListener("click", async () => {
      const pid = document.getElementById("alt-prod-select").value;
      const errEl = document.getElementById("alt-error");
      const resEl = document.getElementById("alt-result");

      errEl.hidden = true;
      resEl.hidden = true;

      try {
        const res = await fetch(`/api/products/${encodeURIComponent(pid)}/alternatives`);
        const data = await res.json();
        if (!res.ok) {
          errEl.textContent = data.error || "Unable to load alternatives.";
          errEl.hidden = false;
          return;
        }
        if (!data.alternatives || data.alternatives.length === 0) {
          resEl.innerHTML = `<p class="alert-info">${data.message}</p>`;
        } else {
          const cards = data.alternatives
            .map(
              (a) => `
              <div class="claim-card">
                <div class="claim-card-header">
                  <strong>${a.product_name} (${a.product_id})</strong>
                  <span class="claim-status status-supported">-${a.reduction_kg_co2e} kg CO2e (${a.reduction_pct}% less)</span>
                </div>
                <p class="claim-meta">Category: ${a.category} | Material: ${a.material} | Total: ${a.total_kg_co2e} kg CO2e</p>
              </div>`
            )
            .join("");
          resEl.innerHTML = `<p class="alert-info">${data.message}</p><div class="claims-list">${cards}</div>`;
        }
        resEl.hidden = false;
      } catch {
        errEl.textContent = "Network error while fetching alternatives.";
        errEl.hidden = false;
      }
    });
  }

  // Feature: Analysis History & PDF Download
  const btnHistory = document.getElementById("btn-load-history");
  if (btnHistory) {
    btnHistory.addEventListener("click", async () => {
      const errEl = document.getElementById("history-error");
      const resEl = document.getElementById("history-result");
      errEl.hidden = true;
      resEl.hidden = true;
      btnHistory.disabled = true;
      btnHistory.textContent = "Loading...";

      try {
        const res = await fetch("/api/user/history");
        const data = await res.json();
        if (!res.ok) {
          errEl.textContent = data.error || "Please log in to view your analysis history.";
          errEl.hidden = false;
          return;
        }
        const rows = data.history || [];
        if (rows.length === 0) {
          resEl.innerHTML = `<p class="alert-info">No analysis history found yet.</p>`;
        } else {
          const trs = rows
            .map(
              (r) => `
              <tr>
                <td>${r.product_name}</td>
                <td>${r.source || "EcoCart Analyzer"}</td>
                <td>${r.total_kg_co2e} kg CO2e</td>
                <td>${r.created_at}</td>
                <td><a class="chip-btn" href="/api/reports/analysis/${r.id}/pdf" target="_blank" rel="noopener">Download PDF</a></td>
              </tr>`
            )
            .join("");
          resEl.innerHTML = `
            <div style="overflow-x:auto;">
              <table style="width:100%;border-collapse:collapse;font-size:0.86rem;">
                <thead>
                  <tr style="text-align:left;border-bottom:1px solid #d8e5dd;">
                    <th>Product</th><th>Type</th><th>Footprint</th><th>Date</th><th>Report</th>
                  </tr>
                </thead>
                <tbody>${trs}</tbody>
              </table>
            </div>`;
        }
        resEl.hidden = false;
      } catch {
        errEl.textContent = "Network error while loading analysis history.";
        errEl.hidden = false;
      } finally {
        btnHistory.disabled = false;
        btnHistory.textContent = "Load Analysis History";
      }
    });
  }

  // Feature 5: Monthly Carbon Summary
  const btnMonthly = document.getElementById("btn-load-monthly");
  if (btnMonthly) {
    btnMonthly.addEventListener("click", async () => {
      const errEl = document.getElementById("monthly-error");
      const resEl = document.getElementById("monthly-result");
      errEl.hidden = true;
      resEl.hidden = true;

      try {
        const res = await fetch("/api/user/monthly-summary");
        const data = await res.json();
        if (!res.ok) {
          errEl.textContent = data.error || "Please log in to view your monthly summary.";
          errEl.hidden = false;
          return;
        }
        if (!data.months || data.months.length === 0) {
          resEl.innerHTML = `<p class="alert-info">No analysis history found yet.</p>`;
        } else {
          const rows = data.months
            .map(
              (m) => `<tr><td>${m.month}</td><td>${m.analysis_count}</td><td>${m.total_kg_co2e} kg CO2e</td><td>${m.avg_kg_co2e} kg CO2e</td></tr>`
            )
            .join("");
          resEl.innerHTML = `
            <p class="alert-info"><strong>Trend:</strong> ${data.trend}</p>
            <table style="width:100%;border-collapse:collapse;font-size:0.88rem;">
              <thead><tr style="text-align:left;border-bottom:1px solid #d8e5dd;"><th>Month</th><th>Analyses</th><th>Total</th><th>Average</th></tr></thead>
              <tbody>${rows}</tbody>
            </table>`;
        }
        resEl.hidden = false;
      } catch {
        errEl.textContent = "Network error while loading monthly summary.";
        errEl.hidden = false;
      }
    });
  }

  // Feature 1: Admin Monitoring Dashboard
  const btnMonitoring = document.getElementById("btn-load-monitoring");
  if (btnMonitoring) {
    btnMonitoring.addEventListener("click", async () => {
      const errEl = document.getElementById("monitoring-error");
      const resEl = document.getElementById("monitoring-result");
      errEl.hidden = true;
      resEl.hidden = true;

      try {
        const res = await fetch("/api/admin/monitoring");
        const data = await res.json();
        if (!res.ok) {
          errEl.textContent = data.error || "Admin access required.";
          errEl.hidden = false;
          return;
        }
        const s = data.summary || {};
        const recent = (data.recent_analyses || [])
          .slice(0, 10)
          .map(
            (r) => `<tr><td>${r.user_name}</td><td>${r.product_name}</td><td>${r.category || "-"}</td><td>${r.total_kg_co2e} kg CO2e</td><td>${r.created_at}</td></tr>`
          )
          .join("");
        const active = (data.most_active_users || [])
          .map((u) => `<li>${u.user_name} (${u.email}) – ${u.total_analyses} analyses</li>`)
          .join("");
        const highest = (data.highest_carbon_users || [])
          .map((u) => `<li>${u.user_name} (${u.email}) – ${Number(u.total_carbon_kg).toFixed(3)} kg CO2e</li>`)
          .join("");

        resEl.innerHTML = `
          <div class="metrics-grid" style="margin-bottom:1rem;">
            <div class="metric-card"><span class="metric-title">Total Analyses</span><strong class="metric-value">${s.total_analyses ?? 0}</strong></div>
            <div class="metric-card"><span class="metric-title">Total Carbon</span><strong class="metric-value">${Number(s.total_carbon_kg ?? s.total_carbon ?? 0).toFixed(3)} kg CO2e</strong></div>
            <div class="metric-card"><span class="metric-title">Average Carbon</span><strong class="metric-value">${Number(s.average_carbon_kg ?? s.average_carbon ?? 0).toFixed(3)} kg CO2e</strong></div>
            <div class="metric-card"><span class="metric-title">Highest Carbon</span><strong class="metric-value">${Number(s.highest_carbon_kg ?? s.highest_carbon ?? 0).toFixed(3)} kg CO2e</strong></div>
          </div>
          <h3>Recent Analyses</h3>
          <table style="width:100%;border-collapse:collapse;font-size:0.86rem;margin-bottom:1rem;">
            <thead><tr style="text-align:left;border-bottom:1px solid #d8e5dd;"><th>User</th><th>Product</th><th>Category</th><th>Footprint</th><th>Date</th></tr></thead>
            <tbody>${recent || "<tr><td colspan='5'>No analyses recorded yet.</td></tr>"}</tbody>
          </table>
          <div class="metrics-grid">
            <div class="metric-card"><span class="metric-title">Most Active Users</span><ul style="padding-left:1.1rem;font-size:0.86rem;">${active || "<li>None</li>"}</ul></div>
            <div class="metric-card"><span class="metric-title">Highest Carbon Users</span><ul style="padding-left:1.1rem;font-size:0.86rem;">${highest || "<li>None</li>"}</ul></div>
          </div>`;
        resEl.hidden = false;
      } catch {
        errEl.textContent = "Network error while loading admin monitoring.";
        errEl.hidden = false;
      }
    });
  }

  populateProductSelectors();
})();
