const modClaimsBtn = document.getElementById("mod-claims-btn");
const modCarbonBtn = document.getElementById("mod-carbon-btn");
const moduleClaims = document.getElementById("module-claims");
const moduleCarbon = document.getElementById("module-carbon");

const claimsForm = document.getElementById("claims-form");
const claimsError = document.getElementById("claims-error");
const claimsResults = document.getElementById("claims-results");
const claimsLimitation = document.getElementById("claims-limitation");
const claimsList = document.getElementById("claims-list");

function switchModule(mod) {
  const isClaims = mod === "claims";
  modClaimsBtn.classList.toggle("active", isClaims);
  modCarbonBtn.classList.toggle("active", !isClaims);
  moduleClaims.hidden = !isClaims;
  moduleCarbon.hidden = isClaims;
}

modClaimsBtn.addEventListener("click", () => switchModule("claims"));
modCarbonBtn.addEventListener("click", () => switchModule("carbon"));

claimsForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const urlVal = document.getElementById("claims-url").value.trim();
  const descVal = document.getElementById("claims-description").value.trim();

  if (!urlVal && !descVal) {
    claimsError.textContent = "Please enter a product URL or paste a product description/advertisement.";
    claimsError.hidden = false;
    claimsResults.hidden = true;
    return;
  }

  if (urlVal) {
    const urlErr = validateProductUrl(urlVal);
    if (urlErr) {
      claimsError.textContent = urlErr;
      claimsError.hidden = false;
      claimsResults.hidden = true;
      return;
    }
  }

  claimsError.hidden = true;
  try {
    const response = await fetch("/api/claims/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: urlVal, description: descVal }),
    });
    const data = await response.json();
    if (!response.ok) {
      claimsError.textContent = data.error || "Unable to verify eco-claims.";
      claimsError.hidden = false;
      claimsResults.hidden = true;
      return;
    }

    claimsLimitation.textContent = data.limitation_notice;
    claimsList.innerHTML = "";

    if (!data.claims || data.claims.length === 0) {
      claimsList.innerHTML =
        '<p class="panel-desc">No specific environmental claims (e.g., 100% Organic Cotton, Carbon Neutral, Biodegradable) were detected in the provided text.</p>';
    } else {
      data.claims.forEach((item) => {
        const card = document.createElement("div");
        card.className = "claim-card";
        const statusClass =
          item.status === "Supported"
            ? "status-supported"
            : item.status === "Contradicted"
            ? "status-contradicted"
            : "status-insufficient";

        card.innerHTML = `
          <div class="claim-card-header">
            <strong>${item.claim}</strong>
            <span class="claim-status ${statusClass}">${item.status}</span>
          </div>
          <p class="claim-meta"><strong>Reasoning:</strong> ${item.reasoning}</p>
          <p class="claim-meta"><strong>Evidence:</strong> ${item.evidence_title} (${item.publisher})</p>
          <p class="claim-meta"><strong>Summary:</strong> ${item.evidence_summary}</p>
          ${item.source_url ? `<p class="claim-meta"><strong>Source:</strong> <a href="${item.source_url}" target="_blank" rel="noopener noreferrer">${item.source_url}</a></p>` : ""}
          ${item.missing_evidence ? `<p class="claim-missing"><strong>Missing Evidence:</strong> ${item.missing_evidence}</p>` : ""}
        `;
        claimsList.appendChild(card);
      });
    }
    claimsResults.hidden = false;
  } catch {
    claimsError.textContent = "Network error: Unable to reach the EcoCart backend server.";
    claimsError.hidden = false;
    claimsResults.hidden = true;
  }
});

const tabUrlBtn = document.getElementById("tab-url");
const tabManualBtn = document.getElementById("tab-manual");
const panelUrl = document.getElementById("panel-url");
const panelManual = document.getElementById("panel-manual");

const urlForm = document.getElementById("url-form");
const urlFallbackBox = document.getElementById("url-fallback-box");
const urlFallbackForm = document.getElementById("url-fallback-form");
const urlFallbackMessage = document.getElementById("url-fallback-message");
const manualForm = document.getElementById("manual-form");
const errorBanner = document.getElementById("error-banner");
const resultSection = document.getElementById("result-section");
const sampleChips = document.getElementById("sample-chips");

function switchTab(mode) {
  const isUrl = mode === "url";
  tabUrlBtn.classList.toggle("active", isUrl);
  tabManualBtn.classList.toggle("active", !isUrl);
  tabUrlBtn.setAttribute("aria-selected", String(isUrl));
  tabManualBtn.setAttribute("aria-selected", String(!isUrl));

  panelUrl.hidden = !isUrl;
  panelManual.hidden = isUrl;
  clearError();
}

tabUrlBtn.addEventListener("click", () => switchTab("url"));
tabManualBtn.addEventListener("click", () => switchTab("manual"));

function toKilograms(value, unit) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return value;
  return unit === "g" ? numeric / 1000 : numeric;
}

function showError(message) {
  errorBanner.textContent = message;
  errorBanner.hidden = false;
  resultSection.hidden = true;
}

function clearError() {
  errorBanner.textContent = "";
  errorBanner.hidden = true;
}

function renderResult(data) {
  clearError();

  const { product, emissions, source, disclaimer } = data;

  document.getElementById("result-source").textContent = source;
  document.getElementById("result-name").textContent = product.product_name;
  document.getElementById("result-category").textContent = product.category;
  document.getElementById("result-total").textContent = `${emissions.total_kg_co2e.toFixed(3)} kg CO2e`;

  document.getElementById("result-mfg-emissions").textContent = `${emissions.manufacturing_kg_co2e.toFixed(3)} kg CO2e`;
  document.getElementById("result-mfg-factor").textContent = `Factor: ${emissions.manufacturing_factor} kg CO2e/kg`;

  document.getElementById("result-trans-emissions").textContent = `${emissions.transport_kg_co2e.toFixed(3)} kg CO2e`;
  document.getElementById("result-trans-factor").textContent = `Factor: ${emissions.transport_factor} kg CO2e/tonne-km`;

  const total = emissions.total_kg_co2e > 0 ? emissions.total_kg_co2e : 1;
  const mfgPct = ((emissions.manufacturing_kg_co2e / total) * 100).toFixed(1);
  const transPct = ((emissions.transport_kg_co2e / total) * 100).toFixed(1);

  document.getElementById("bar-mfg").style.width = `${mfgPct}%`;
  document.getElementById("bar-trans").style.width = `${transPct}%`;
  document.getElementById("pct-mfg").textContent = `${mfgPct}%`;
  document.getElementById("pct-trans").textContent = `${transPct}%`;

  document.getElementById("info-material").textContent = product.material;
  document.getElementById("info-weight").textContent = `${product.weight_kg} kg`;
  document.getElementById("info-mfg-loc").textContent = product.manufacturing_location;
  document.getElementById("info-del-loc").textContent = product.delivery_location;
  document.getElementById("info-distance").textContent = `${product.transport_distance_km} km`;
  document.getElementById("info-mode").textContent = product.transport_mode;

  document.getElementById("result-disclaimer").textContent = disclaimer;
  resultSection.hidden = false;
  resultSection.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function validateProductUrl(rawUrl) {
  if (!rawUrl) {
    return "Please enter a product URL to analyze.";
  }
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return "Unsupported URL scheme. Please enter a valid http:// or https:// product URL.";
    }
    if (!parsed.hostname || !parsed.hostname.includes(".")) {
      return "Please enter a valid product URL (e.g., https://www.amazon.in/dp/...).";
    }
  } catch {
    return "Please enter a valid product URL (e.g., https://www.amazon.in/dp/...).";
  }
  return "";
}

urlForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const urlValue = document.getElementById("product-url").value.trim();

  const urlError = validateProductUrl(urlValue);
  if (urlError) {
    urlFallbackBox.hidden = true;
    showError(urlError);
    return;
  }

  try {
    const response = await fetch("/api/analyze/url", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: urlValue }),
    });
    const data = await response.json();
    if (!response.ok) {
      showError(data.error || "Unable to analyze product URL.");
      return;
    }

    if (data.matched === false) {
      clearError();
      resultSection.hidden = true;
      urlFallbackMessage.textContent =
        data.message ||
        "We couldn't automatically retrieve this product's information. Please enter the product details below to continue carbon footprint analysis.";
      document.getElementById("fallback-url").value = data.url || urlValue;
      urlFallbackBox.hidden = false;
      urlFallbackBox.scrollIntoView({ behavior: "smooth", block: "nearest" });
      return;
    }

    urlFallbackBox.hidden = true;
    renderResult(data);
  } catch (err) {
    showError("Network error: Unable to reach the EcoCart backend server.");
  }
});

urlFallbackForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const payload = {
    product_url: document.getElementById("fallback-url").value.trim(),
    product_name: document.getElementById("fallback-name").value.trim(),
    category: document.getElementById("fallback-category").value.trim(),
    material: document.getElementById("fallback-material").value,
    weight_kg: toKilograms(
      document.getElementById("fallback-weight").value,
      document.getElementById("fallback-weight-unit").value
    ),
    manufacturing_location: document.getElementById("fallback-mfg-loc").value.trim(),
    delivery_location: document.getElementById("fallback-del-loc").value.trim(),
    transport_distance_km: document.getElementById("fallback-distance").value,
    transport_mode: document.getElementById("fallback-mode").value,
  };

  try {
    const response = await fetch("/api/analyze/manual", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await response.json();
    if (!response.ok) {
      showError(data.error || "Unable to analyze product details.");
      return;
    }
    renderResult(data);
  } catch (err) {
    showError("Network error: Unable to reach the EcoCart backend server.");
  }
});

manualForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const payload = {
    product_name: document.getElementById("manual-name").value.trim(),
    category: document.getElementById("manual-category").value.trim(),
    material: document.getElementById("manual-material").value,
    weight_kg: toKilograms(
      document.getElementById("manual-weight").value,
      document.getElementById("manual-weight-unit").value
    ),
    manufacturing_location: document.getElementById("manual-mfg-loc").value.trim(),
    delivery_location: document.getElementById("manual-del-loc").value.trim(),
    transport_distance_km: document.getElementById("manual-distance").value,
    transport_mode: document.getElementById("manual-mode").value,
  };

  try {
    const response = await fetch("/api/analyze/manual", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await response.json();
    if (!response.ok) {
      showError(data.error || "Unable to analyze product details.");
      return;
    }
    renderResult(data);
  } catch (err) {
    showError("Network error: Unable to reach the EcoCart backend server.");
  }
});

async function loadSampleUrls() {
  try {
    const response = await fetch("/api/sample-urls");
    if (!response.ok) return;
    const data = await response.json();
    (data.samples || []).forEach((item) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "chip-btn";
      btn.textContent = `${item.product_id}: ${item.product_name}`;
      btn.addEventListener("click", () => {
        document.getElementById("product-url").value = item.product_url;
      });
      sampleChips.appendChild(btn);
    });
  } catch {
    // Ignore if sample URLs fail to load
  }
}

loadSampleUrls();
