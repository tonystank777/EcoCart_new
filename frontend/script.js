
"use strict";

/* =========================================================
   ECOCART - AUTHENTICATION
========================================================= */

const authScreen = document.getElementById("auth-screen");
const dashboardSection = document.getElementById("dashboard-section");
const appContent = document.getElementById("app-content");
const appHeader = document.getElementById("app-header");

const loginTab = document.getElementById("login-tab");
const registerTab = document.getElementById("register-tab");
const loginForm = document.getElementById("login-form");
const registerForm = document.getElementById("register-form");
const authMessage = document.getElementById("auth-message");

const headerUser = document.getElementById("header-user");
const headerUserName = document.getElementById("header-user-name");
const logoutBtn = document.getElementById("logout-btn");

const dashboardUserName = document.getElementById("dashboard-user-name");
const dashboardRole = document.getElementById("dashboard-role");

const userDashboard = document.getElementById("user-dashboard");
const adminDashboard = document.getElementById("admin-dashboard");

const openCarbonBtn = document.getElementById("open-carbon-btn");
const openClaimsBtn = document.getElementById("open-claims-btn");

const adminCheckBtn = document.getElementById("admin-check-btn");
const adminCheckResult = document.getElementById("admin-check-result");

const adminCarbonBtn = document.getElementById("admin-carbon-btn");
const adminClaimsBtn = document.getElementById("admin-claims-btn");

const authTitle = document.getElementById("auth-title");
const authSubtitle = document.getElementById("auth-subtitle");

const showRegisterBtn = document.getElementById("show-register");
const showLoginBtn = document.getElementById("show-login");

let currentUser = null;


/* =========================================================
   AUTH MESSAGE AND TAB SWITCHING
========================================================= */

function showAuthMessage(message, type = "error") {
  authMessage.textContent = message;
  authMessage.hidden = false;

  authMessage.classList.remove("error", "success", "alert-success");
  authMessage.classList.add(type === "success" ? "success" : "error");
}

function clearAuthMessage() {
  authMessage.textContent = "";
  authMessage.hidden = true;
  authMessage.classList.remove("error", "success", "alert-success");
}

function switchAuthTab(mode) {
  const isLogin = mode === "login";

  loginTab.classList.toggle("active", isLogin);
  registerTab.classList.toggle("active", !isLogin);

  loginForm.hidden = !isLogin;
  registerForm.hidden = isLogin;

  if (authTitle) {
    authTitle.innerHTML = isLogin
      ? 'Welcome back<span>.</span>'
      : 'Create your account<span>.</span>';
  }

  if (authSubtitle) {
    authSubtitle.textContent = isLogin
      ? "Sign in to continue your sustainable journey."
      : "Join EcoCart and start making greener choices.";
  }

  clearAuthMessage();
}

loginTab.addEventListener("click", () => switchAuthTab("login"));
registerTab.addEventListener("click", () => switchAuthTab("register"));

if (showRegisterBtn) {
  showRegisterBtn.addEventListener("click", () => {
    switchAuthTab("register");
  });
}

if (showLoginBtn) {
  showLoginBtn.addEventListener("click", () => {
    switchAuthTab("login");
  });
}


/* =========================================================
   SHOW AUTHENTICATED APPLICATION
========================================================= */

function showAuthenticatedApplication(user) {
  currentUser = user;

  authScreen.hidden = true;
  dashboardSection.hidden = false;
  appContent.hidden = false;

  if (appHeader) {
    appHeader.hidden = false;
  }

  headerUser.hidden = false;

  headerUserName.textContent = `${user.name} (${user.role})`;

  dashboardUserName.textContent = user.name;

  dashboardRole.textContent =
    user.role === "admin" ? "Administrator" : "User";

  userDashboard.hidden = user.role !== "user";
  adminDashboard.hidden = user.role !== "admin";

  adminCheckResult.textContent = "";

  switchModule("claims");
  switchTab("url");
}


/* =========================================================
   SHOW LOGGED OUT APPLICATION
========================================================= */

function showLoggedOutApplication() {
  currentUser = null;

  authScreen.hidden = false;
  dashboardSection.hidden = true;
  appContent.hidden = true;

  if (appHeader) {
    appHeader.hidden = true;
  }

  headerUser.hidden = true;

  loginForm.reset();
  registerForm.reset();

  switchAuthTab("login");

  claimsResults.hidden = true;
  claimsError.hidden = true;
  claimsLimitation.hidden = true;

  resultSection.hidden = true;
  urlFallbackBox.hidden = true;

  clearError();
  clearAuthMessage();

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
}


/* =========================================================
   REGISTRATION
========================================================= */

registerForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearAuthMessage();

  const name = document.getElementById("register-name").value.trim();
  const email = document.getElementById("register-email").value.trim();
  const password = document.getElementById("register-password").value;
  const confirmPassword = document.getElementById(
    "register-confirm-password"
  ).value;

  if (!name || !email || !password || !confirmPassword) {
    showAuthMessage("Please fill in all registration fields.");
    return;
  }

  if (password.length < 8) {
    showAuthMessage("Password must contain at least 8 characters.");
    return;
  }

  if (password !== confirmPassword) {
    showAuthMessage("Passwords do not match.");
    return;
  }

  const submitButton = registerForm.querySelector(
    'button[type="submit"]'
  );

  submitButton.disabled = true;
  submitButton.textContent = "Creating account...";

  try {
    const response = await fetch("/api/auth/register", {
      method: "POST",
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        name,
        email,
        password
      })
    });

    const data = await response.json();

    if (!response.ok) {
      showAuthMessage(data.error || "Registration failed.");
      return;
    }

    registerForm.reset();
    switchAuthTab("login");

    showAuthMessage(
      "Registration successful! Please log in with your new account.",
      "success"
    );

    document.getElementById("login-email").value = email;

  } catch (error) {
    showAuthMessage(
      "Unable to connect to the EcoCart server."
    );
  } finally {
    submitButton.disabled = false;
    submitButton.innerHTML = 'Create account <span>→</span>';
  }
});


/* =========================================================
   LOGIN
========================================================= */

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearAuthMessage();

  const email = document.getElementById("login-email").value.trim();
  const password = document.getElementById("login-password").value;

  if (!email || !password) {
    showAuthMessage("Please enter your email and password.");
    return;
  }

  const submitButton = loginForm.querySelector(
    'button[type="submit"]'
  );

  submitButton.disabled = true;
  submitButton.innerHTML = "Signing in...";

  try {
    const response = await fetch("/api/auth/login", {
      method: "POST",
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        email,
        password
      })
    });

    const data = await response.json();

    if (!response.ok) {
      showAuthMessage(data.error || "Login failed.");
      return;
    }

    if (
      !data.user ||
      !["user", "admin"].includes(data.user.role)
    ) {
      showAuthMessage(
        "Invalid account information returned by server."
      );
      return;
    }

    loginForm.reset();
    showAuthenticatedApplication(data.user);

    window.scrollTo({
      top: 0,
      behavior: "smooth"
    });

  } catch (error) {
    showAuthMessage(
      "Unable to connect to the EcoCart server."
    );
  } finally {
    submitButton.disabled = false;
    submitButton.innerHTML = 'Sign in <span>→</span>';
  }
});


/* =========================================================
   RESTORE LOGIN SESSION
========================================================= */

async function restoreSession() {
  try {
    const response = await fetch("/api/auth/me", {
      method: "GET",
      credentials: "same-origin"
    });

    if (!response.ok) {
      showLoggedOutApplication();
      return;
    }

    const data = await response.json();

    if (
      !data.user ||
      !["user", "admin"].includes(data.user.role)
    ) {
      showLoggedOutApplication();
      return;
    }

    showAuthenticatedApplication(data.user);

  } catch (error) {
    showLoggedOutApplication();
  }
}


/* =========================================================
   LOGOUT
========================================================= */

logoutBtn.addEventListener("click", async () => {
  logoutBtn.disabled = true;
  logoutBtn.textContent = "Logging out...";

  try {
    const response = await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "same-origin"
    });

    if (!response.ok) {
      alert("Unable to log out. Please try again.");
      return;
    }

    showLoggedOutApplication();

  } catch (error) {
    alert("Unable to connect to the EcoCart server.");
  } finally {
    logoutBtn.disabled = false;
    logoutBtn.textContent = "Logout";
  }
});


/* =========================================================
   ADMIN ACCESS CHECK
========================================================= */

if (adminCheckBtn) {
  adminCheckBtn.addEventListener("click", async () => {
    adminCheckResult.textContent =
      "Checking administrator access...";

    try {
      const response = await fetch("/api/admin/check", {
        method: "GET",
        credentials: "same-origin"
      });

      const data = await response.json();

      if (!response.ok) {
        adminCheckResult.textContent =
          data.error || "Admin access denied.";
        return;
      }

      adminCheckResult.textContent =
        data.message || "Admin access granted.";

    } catch (error) {
      adminCheckResult.textContent =
        "Unable to contact the backend server.";
    }
  });
}


/* =========================================================
   DASHBOARD NAVIGATION
========================================================= */

function openCarbonAnalyzer() {
  switchModule("carbon");

  document.getElementById("module-carbon").scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
}

function openClaimsVerification() {
  switchModule("claims");

  document.getElementById("module-claims").scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
}

openCarbonBtn.addEventListener("click", openCarbonAnalyzer);
openClaimsBtn.addEventListener("click", openClaimsVerification);

if (adminCarbonBtn) {
  adminCarbonBtn.addEventListener("click", openCarbonAnalyzer);
}

if (adminClaimsBtn) {
  adminClaimsBtn.addEventListener("click", openClaimsVerification);
}


/* =========================================================
   MODULE NAVIGATION
========================================================= */

const modClaimsBtn = document.getElementById("mod-claims-btn");
const modCarbonBtn = document.getElementById("mod-carbon-btn");

const moduleClaims = document.getElementById("module-claims");
const moduleCarbon = document.getElementById("module-carbon");

function switchModule(mod) {
  const isClaims = mod === "claims";

  modClaimsBtn.classList.toggle("active", isClaims);
  modCarbonBtn.classList.toggle("active", !isClaims);

  moduleClaims.hidden = !isClaims;
  moduleCarbon.hidden = isClaims;
}

modClaimsBtn.addEventListener("click", () => {
  switchModule("claims");
});

modCarbonBtn.addEventListener("click", () => {
  switchModule("carbon");
});


/* =========================================================
   MODULE 1 - ECO-CLAIM VERIFICATION
========================================================= */

const claimsForm = document.getElementById("claims-form");
const claimsError = document.getElementById("claims-error");
const claimsResults = document.getElementById("claims-results");
const claimsLimitation = document.getElementById("claims-limitation");
const claimsList = document.getElementById("claims-list");

claimsForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const productIdVal = (document.getElementById("claims-product-id")?.value || "").trim();
  const urlVal = document.getElementById("claims-url").value.trim();

  const descVal = document.getElementById(
    "claims-description"
  ).value.trim();

  if (!productIdVal && !urlVal && !descVal) {
    claimsError.textContent =
      "Please enter a Product ID, Product URL, or paste a product description/advertisement.";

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
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        product_id: productIdVal,
        url: urlVal,
        description: descVal
      })
    });

    const data = await response.json();

    if (!response.ok) {
      claimsError.textContent =
        data.error || "Unable to verify eco-claims.";

      claimsError.hidden = false;
      claimsResults.hidden = true;
      return;
    }

    claimsLimitation.textContent =
      data.limitation_notice || "";

    claimsLimitation.hidden = !data.limitation_notice;

    claimsList.replaceChildren();

    if (!data.claims || data.claims.length === 0) {
      const message = document.createElement("p");

      message.className = "panel-desc";

      message.textContent =
        "No specific environmental claims were detected in the provided text.";

      claimsList.appendChild(message);

    } else {
      data.claims.forEach((item) => {
        const card = document.createElement("div");
        card.className = "claim-card";

        const header = document.createElement("div");
        header.className = "claim-card-header";

        const claimTitle = document.createElement("strong");
        claimTitle.textContent =
          item.claim || "Environmental claim";

        const status = document.createElement("span");
        status.className = "claim-status";

        if (item.status === "Supported") {
          status.classList.add("status-supported");
        } else if (item.status === "Contradicted") {
          status.classList.add("status-contradicted");
        } else {
          status.classList.add("status-insufficient");
        }

        status.textContent =
          item.status || "Insufficient Evidence";

        header.append(claimTitle, status);
        card.appendChild(header);

        function addClaimDetail(
          label,
          value,
          className = "claim-meta"
        ) {
          if (!value) return;

          const paragraph = document.createElement("p");
          paragraph.className = className;

          const strong = document.createElement("strong");
          strong.textContent = `${label}: `;

          paragraph.append(
            strong,
            document.createTextNode(String(value))
          );

          card.appendChild(paragraph);
        }

        addClaimDetail("Reasoning", item.reasoning);

        addClaimDetail(
          "Evidence",
          [item.evidence_title, item.publisher]
            .filter(Boolean)
            .join(" - ")
        );

        addClaimDetail(
          "Summary",
          item.evidence_summary
        );

        if (item.source_url) {
          try {
            const sourceUrl = new URL(item.source_url);

            if (
              sourceUrl.protocol === "https:" ||
              sourceUrl.protocol === "http:"
            ) {
              const paragraph = document.createElement("p");
              paragraph.className = "claim-meta";

              const label = document.createElement("strong");
              label.textContent = "Source: ";

              const link = document.createElement("a");
              link.href = sourceUrl.href;
              link.textContent = sourceUrl.href;
              link.target = "_blank";
              link.rel = "noopener noreferrer";

              paragraph.append(label, link);
              card.appendChild(paragraph);
            }
          } catch {
            // Ignore invalid source URLs.
          }
        }

        addClaimDetail(
          "Missing Evidence",
          item.missing_evidence,
          "claim-missing"
        );

        claimsList.appendChild(card);
      });
    }

    claimsResults.hidden = false;

  } catch (error) {
    claimsError.textContent =
      "Network error: Unable to reach the EcoCart backend server.";

    claimsError.hidden = false;
    claimsResults.hidden = true;
  }
});


/* =========================================================
   MODULE 2 - CARBON FOOTPRINT ANALYZER
========================================================= */

const tabUrlBtn = document.getElementById("tab-url");
const tabManualBtn = document.getElementById("tab-manual");

const panelUrl = document.getElementById("panel-url");
const panelManual = document.getElementById("panel-manual");

const urlForm = document.getElementById("url-form");
const urlFallbackBox = document.getElementById("url-fallback-box");
const urlFallbackForm = document.getElementById("url-fallback-form");

const manualForm = document.getElementById("manual-form");

const errorBanner = document.getElementById("error-banner");
const resultSection = document.getElementById("result-section");
const sampleChips = document.getElementById("sample-chips");


/* Create fallback message element if needed */

let urlFallbackMessage = document.getElementById(
  "url-fallback-message"
);

if (!urlFallbackMessage) {
  urlFallbackMessage = document.createElement("p");
  urlFallbackMessage.id = "url-fallback-message";
  urlFallbackMessage.className = "disclaimer";

  urlFallbackBox.prepend(urlFallbackMessage);
}


/* =========================================================
   ANALYZER TABS
========================================================= */

function switchTab(mode) {
  const isUrl = mode === "url";

  tabUrlBtn.classList.toggle("active", isUrl);
  tabManualBtn.classList.toggle("active", !isUrl);

  tabUrlBtn.setAttribute(
    "aria-selected",
    String(isUrl)
  );

  tabManualBtn.setAttribute(
    "aria-selected",
    String(!isUrl)
  );

  panelUrl.hidden = !isUrl;
  panelManual.hidden = isUrl;

  clearError();
}

tabUrlBtn.addEventListener("click", () => {
  switchTab("url");
});

tabManualBtn.addEventListener("click", () => {
  switchTab("manual");
});


/* =========================================================
   WEIGHT CONVERSION
========================================================= */

function toKilograms(value, unit) {
  const numeric = Number(value);

  if (!Number.isFinite(numeric)) {
    return value;
  }

  return unit === "g" ? numeric / 1000 : numeric;
}


/* =========================================================
   ERROR HANDLING
========================================================= */

function showError(message) {
  errorBanner.textContent = message;
  errorBanner.hidden = false;
  resultSection.hidden = true;
}

function clearError() {
  errorBanner.textContent = "";
  errorBanner.hidden = true;
}


/* =========================================================
   RENDER CARBON FOOTPRINT RESULT
========================================================= */

function renderResult(data) {
  clearError();

  const {
    product,
    emissions,
    source,
    disclaimer
  } = data;

  if (!product || !emissions) {
    showError(
      "Invalid analysis result received from the server."
    );
    return;
  }

  document.getElementById("result-source").textContent =
    source || "";

  document.getElementById("result-name").textContent =
    product.product_name || "Unknown Product";

  document.getElementById("result-category").textContent =
    product.category || "Uncategorized";

  document.getElementById("result-total").textContent =
    `${Number(emissions.total_kg_co2e).toFixed(3)} kg CO2e`;

  document.getElementById("result-mfg-emissions").textContent =
    `${Number(emissions.manufacturing_kg_co2e).toFixed(3)} kg CO2e`;

  document.getElementById("result-mfg-factor").textContent =
    `Factor: ${emissions.manufacturing_factor} kg CO2e/kg`;

  document.getElementById("result-trans-emissions").textContent =
    `${Number(emissions.transport_kg_co2e).toFixed(3)} kg CO2e`;

  document.getElementById("result-trans-factor").textContent =
    `Factor: ${emissions.transport_factor} kg CO2e/tonne-km`;

  const total = Number(emissions.total_kg_co2e);

  const manufacturing = Number(
    emissions.manufacturing_kg_co2e
  );

  const transportation = Number(
    emissions.transport_kg_co2e
  );

  const safeTotal = total > 0 ? total : 1;

  const mfgPct = (
    manufacturing / safeTotal * 100
  ).toFixed(1);

  const transPct = (
    transportation / safeTotal * 100
  ).toFixed(1);

  document.getElementById("bar-mfg").style.width =
    `${mfgPct}%`;

  document.getElementById("bar-trans").style.width =
    `${transPct}%`;

  document.getElementById("pct-mfg").textContent =
    `${mfgPct}%`;

  document.getElementById("pct-trans").textContent =
    `${transPct}%`;

  document.getElementById("info-material").textContent =
    product.material || "--";

  document.getElementById("info-weight").textContent =
    `${product.weight_kg} kg`;

  document.getElementById("info-mfg-loc").textContent =
    product.manufacturing_location || "--";

  document.getElementById("info-del-loc").textContent =
    product.delivery_location || "--";

  document.getElementById("info-distance").textContent =
    `${product.transport_distance_km} km`;

  document.getElementById("info-mode").textContent =
    product.transport_mode || "--";

  document.getElementById("result-disclaimer").textContent =
    disclaimer || "";

  resultSection.hidden = false;

  resultSection.scrollIntoView({
    behavior: "smooth",
    block: "nearest"
  });
}


/* =========================================================
   PRODUCT URL VALIDATION
========================================================= */

function validateProductUrl(rawUrl) {
  if (!rawUrl) {
    return "Please enter a product URL to analyze.";
  }

  try {
    const parsed = new URL(rawUrl);

    if (
      parsed.protocol !== "http:" &&
      parsed.protocol !== "https:"
    ) {
      return "Unsupported URL scheme. Please enter a valid http:// or https:// product URL.";
    }

    if (
      !parsed.hostname ||
      !parsed.hostname.includes(".")
    ) {
      return "Please enter a valid product URL.";
    }

  } catch {
    return "Please enter a valid product URL.";
  }

  return "";
}


/* =========================================================
   URL ANALYZER
========================================================= */

urlForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const urlValue = document.getElementById(
    "product-url"
  ).value.trim();

  const urlError = validateProductUrl(urlValue);

  if (urlError) {
    urlFallbackBox.hidden = true;
    showError(urlError);
    return;
  }

  try {
    const response = await fetch("/api/analyze/url", {
      method: "POST",
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        url: urlValue
      })
    });

    const data = await response.json();

    if (!response.ok) {
      showError(
        data.error || "Unable to analyze product URL."
      );
      return;
    }

    if (data.matched === false) {
      clearError();
      resultSection.hidden = true;

      urlFallbackMessage.textContent =
        data.message ||
        "We couldn't automatically retrieve this product's information. Please enter the product details below to continue carbon footprint analysis.";

      document.getElementById("fallback-url").value =
        data.url || urlValue;

      urlFallbackBox.hidden = false;

      urlFallbackBox.scrollIntoView({
        behavior: "smooth",
        block: "nearest"
      });

      return;
    }

    urlFallbackBox.hidden = true;
    renderResult(data);

  } catch (error) {
    showError(
      "Network error: Unable to reach the EcoCart backend server."
    );
  }
});


/* =========================================================
   EXTERNAL URL MANUAL FALLBACK
========================================================= */

urlFallbackForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const payload = {
    product_url: document.getElementById(
      "fallback-url"
    ).value.trim(),

    product_name: document.getElementById(
      "fallback-name"
    ).value.trim(),

    category: document.getElementById(
      "fallback-category"
    ).value.trim(),

    material: document.getElementById(
      "fallback-material"
    ).value,

    weight_kg: toKilograms(
      document.getElementById("fallback-weight").value,
      document.getElementById("fallback-weight-unit").value
    ),

    manufacturing_location: document.getElementById(
      "fallback-mfg-loc"
    ).value.trim(),

    delivery_location: document.getElementById(
      "fallback-del-loc"
    ).value.trim(),

    transport_distance_km: document.getElementById(
      "fallback-distance"
    ).value,

    transport_mode: document.getElementById(
      "fallback-mode"
    ).value
  };

  try {
    const response = await fetch("/api/analyze/manual", {
      method: "POST",
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    const data = await response.json();

    if (!response.ok) {
      showError(
        data.error || "Unable to analyze product details."
      );
      return;
    }

    urlFallbackBox.hidden = true;
    renderResult(data);

  } catch (error) {
    showError(
      "Network error: Unable to reach the EcoCart backend server."
    );
  }
});


/* =========================================================
   MANUAL PRODUCT ANALYZER
========================================================= */

manualForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const payload = {
    product_name: document.getElementById(
      "manual-name"
    ).value.trim(),

    category: document.getElementById(
      "manual-category"
    ).value.trim(),

    material: document.getElementById(
      "manual-material"
    ).value,

    weight_kg: toKilograms(
      document.getElementById("manual-weight").value,
      document.getElementById("manual-weight-unit").value
    ),

    manufacturing_location: document.getElementById(
      "manual-mfg-loc"
    ).value.trim(),

    delivery_location: document.getElementById(
      "manual-del-loc"
    ).value.trim(),

    transport_distance_km: document.getElementById(
      "manual-distance"
    ).value,

    transport_mode: document.getElementById(
      "manual-mode"
    ).value
  };

  try {
    const response = await fetch("/api/analyze/manual", {
      method: "POST",
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    const data = await response.json();

    if (!response.ok) {
      showError(
        data.error || "Unable to analyze product details."
      );
      return;
    }

    renderResult(data);

  } catch (error) {
    showError(
      "Network error: Unable to reach the EcoCart backend server."
    );
  }
});


/* =========================================================
   SAMPLE PRODUCT URLS
========================================================= */

async function loadSampleUrls() {
  try {
    const response = await fetch("/api/sample-urls", {
      credentials: "same-origin"
    });

    if (!response.ok) {
      return;
    }

    const data = await response.json();

    sampleChips.replaceChildren();

    (data.samples || []).forEach((item) => {
      const btn = document.createElement("button");

      btn.type = "button";
      btn.className = "chip-btn";

      btn.textContent =
        `${item.product_id}: ${item.product_name}`;

      btn.addEventListener("click", () => {
        document.getElementById("product-url").value =
          item.product_url;
      });

      sampleChips.appendChild(btn);
    });

  } catch (error) {
    // Ignore sample URL loading failures.
  }
}


/* =========================================================
   APPLICATION INITIALIZATION
========================================================= */

loadSampleUrls();
restoreSession();
