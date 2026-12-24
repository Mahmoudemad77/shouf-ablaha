// Shared utilities, theme, language, and navigation across all 11 pages of Shouf Ablaha
function loadHospitals() {
  if (typeof localStorage === "undefined") return structuredClone(INITIAL_HOSPITALS);
  const savedVersion = localStorage.getItem("ehr_data_version");
  if (savedVersion !== DATA_VERSION) {
    localStorage.setItem("ehr_data_version", DATA_VERSION);
    localStorage.setItem("ehr_hospitals", JSON.stringify(INITIAL_HOSPITALS));
    return structuredClone(INITIAL_HOSPITALS);
  }
  return JSON.parse(localStorage.getItem("ehr_hospitals")) || structuredClone(INITIAL_HOSPITALS);
}

let sharedLang = (typeof localStorage !== "undefined" && localStorage.getItem("ehr_lang")) || "ar";

function formatMoneyShared(egp, lang = sharedLang) {
  if (egp === 0) return lang === "en" ? "Free" : "مجاني";
  if (egp === undefined || egp === null) return "-";
  return `${Number(egp).toLocaleString("en-US")} ${lang === "en" ? "EGP" : "ج.م"}`;
}

function getHospNameShared(h, lang = sharedLang) {
  return lang === "en" && h.name_en ? h.name_en : h.name;
}

function getHospLocShared(h, lang = sharedLang) {
  if (lang === "en" && h.gov_en && h.district_en) return `${h.gov_en} - ${h.district_en}`;
  return `${h.governorate} - ${h.district}`;
}

function getHospTypeShared(h, lang = sharedLang) {
  return lang === "en" && h.type_en ? h.type_en : h.type;
}

function getDeptLabelShared(d, lang = sharedLang) {
  return lang === "en" && d.label_en ? d.label_en : d.label;
}

function bedStatusClassShared(count) {
  if (count === 0) return "beds-none";
  if (count <= 2) return "beds-low";
  return "beds-ok";
}

const NAV_LINKS = [
  { href: "index.html", ar: "الرئيسية", en: "Home" },
  { href: "emergency.html", ar: "دليل الطوارئ", en: "Emergency" },
  { href: "compare.html", ar: "المقارنة", en: "Compare" },
  { href: "calculator.html", ar: "حاسبة التكلفة", en: "Calculator" },
  { href: "insurance.html", ar: "التأمين الطبي", en: "Insurance" },
  { href: "governorates.html", ar: "المحافظات", en: "Governorates" },
  { href: "bookings.html", ar: "طلباتي والمفضلة", en: "My Requests" },
  { href: "hospital-portal.html", ar: "بوابة المستشفيات", en: "Hospital Portal" },
  { href: "about.html", ar: "عن المشروع", en: "About" },
  { href: "faq.html", ar: "الأسئلة والتواصل", en: "FAQ & Contact" }
];

function initSharedChrome(activePage) {
  const savedTheme = localStorage.getItem("ehr_theme");
  const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  const theme = savedTheme || (prefersDark ? "dark" : "light");
  document.documentElement.setAttribute("data-theme", theme);
  document.documentElement.lang = sharedLang;
  document.documentElement.dir = sharedLang === "ar" ? "rtl" : "ltr";

  const currentFile = activePage || window.location.pathname.split("/").pop() || "index.html";
  const headerEl = document.getElementById("sharedNavbar");
  if (headerEl) {
    headerEl.innerHTML = `
      <div class="container nav-content">
        <a href="index.html" class="brand" style="text-decoration:none; color:inherit;">
          <div class="brand-icon">+</div>
          <div>
            <div class="brand-title">${sharedLang === "en" ? "Shouf Ablaha" : "شوف قبلها"}</div>
            <div class="brand-subtitle">${sharedLang === "en" ? "Real-Time Beds & Pricing" : "الأسرّة الفاضية والأسعار بشفافية"}</div>
          </div>
        </a>
        <nav class="main-nav" aria-label="Main Navigation">
          ${NAV_LINKS.map(
            (l) => `<a href="${l.href}" class="nav-link ${currentFile === l.href ? "active" : ""}">${sharedLang === "en" ? l.en : l.ar}</a>`
          ).join("")}
        </nav>
        <div class="nav-actions">
          <button id="sharedLangBtn" class="btn">🌐 ${sharedLang === "ar" ? "EN" : "عربي"}</button>
          <button id="sharedThemeBtn" class="btn">${theme === "dark" ? "☀️" : "🌙"}</button>
        </div>
      </div>
    `;

    document.getElementById("sharedThemeBtn").addEventListener("click", () => {
      const cur = document.documentElement.getAttribute("data-theme");
      const next = cur === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      localStorage.setItem("ehr_theme", next);
      document.getElementById("sharedThemeBtn").textContent = next === "dark" ? "☀️" : "🌙";
    });

    document.getElementById("sharedLangBtn").addEventListener("click", () => {
      sharedLang = sharedLang === "ar" ? "en" : "ar";
      localStorage.setItem("ehr_lang", sharedLang);
      window.location.reload();
    });
  }

  const footerEl = document.getElementById("sharedFooter");
  if (footerEl) {
    footerEl.innerHTML = `
      <div class="container footer-inner">
        <div>
          <strong>${sharedLang === "en" ? "Shouf Ablaha (شوف قبلها)" : "شوف قبلها — رادار مستشفيات مصر"}</strong>
          <p class="footer-note">${sharedLang === "en" ? "Know empty beds & exact prices before you move." : "اعرف الأسرّة الفاضية والأسعار قبل ما تتحرك."}</p>
        </div>
        <div class="footer-links">
          ${NAV_LINKS.map((l) => `<a href="${l.href}">${sharedLang === "en" ? l.en : l.ar}</a>`).join("")}
        </div>
      </div>
    `;
  }
}
