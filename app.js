// Versioned data loader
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

let hospitals = loadHospitals();
let favorites = new Set(JSON.parse(localStorage.getItem("ehr_favorites") || "[]"));
let compareList = [];
let activePreset = null;
let userLocation = null;
let currentView = "grid";
let currentLang = localStorage.getItem("ehr_lang") || "ar";
let leafletMap = null;
let mapMarkersLayer = null;

const I18N = {
  ar: {
    brandTitle: "شوف قبلها",
    brandSubtitle: "متابعة الأسرّة الفاضية والأسعار بشفافية",
    geoLabel: "الأقرب لموقعي",
    geoActive: "تم تحديد موقعك",
    adminBtnLabel: "تحديث مستشفى",
    heroBadge: "⚡ تحديث لحظي لأسرّة الطوارئ والأسعار في مصر",
    heroTitle: "اعرف الأسرّة الفاضية والأسعار قبل ما تتحرك",
    heroDesc: "ابحث باسم المستشفى أو المنطقة أو التأمين الطبي، قارن بين المستشفيات، واحسب التكلفة التقديرية أو اطلب حجز سرير طوارئ قبل ما توصل.",
    searchPlaceholder: "اكتب اسم المستشفى أو المنطقة (مثلاً: دار الفؤاد، 57357، مجدي يعقوب، سموحة...)",
    presetIcu: "عناية مركزة متاحة الآن",
    presetNicu: "حضّانات متاحة",
    presetFree: "مجاني / نفقة دولة",
    presetFav: "المفضلة",
    statHospitalsLabel: "مستشفى مطابقة للبحث",
    statIcuLabel: "سرير عناية مركزة متاح الآن",
    statRegularLabel: "غرفة عادية متاحة الآن",
    statVentilatorsLabel: "جهاز تنفس صناعي متاح",
    lblGov: "المحافظة",
    lblType: "نوع المستشفى",
    lblSpecialty: "التخصص الطبي",
    lblInsurance: "شركة التأمين الطبي",
    lblDept: "القسم / الغرفة",
    lblMaxPrice: "أقصى سعر لليلة",
    lblSort: "ترتيب النتائج",
    availOnlyLabel: "عرض المستشفيات اللي فيها أسرّة متاحة فقط في القسم المختار",
    viewGrid: "البطاقات",
    viewMap: "الخريطة",
    btnReset: "إعادة ضبط",
    btnCompareNow: "قارن الآن",
    btnClear: "مسح",
    compareBarTitle: "⚖️ مقارنة المستشفيات:",
    allGovs: "كل المحافظات",
    allSpecs: "كل التخصصات",
    allIns: "كل شركات التأمين",
    detailsBtn: "التفاصيل والحجز",
    compareBtn: "⚖️ قارن",
    comparedBtn: "✓ للمقارنة",
    freeText: "مجاني",
    egp: "ج.م",
    perNight: "/ ليلة",
    km: "كم",
    minAgo: "د",
    available: "متاح من",
    full: "مكتمل (0 متاح)"
  },
  en: {
    brandTitle: "Shouf Ablaha",
    brandSubtitle: "Real-Time Hospital Beds & Transparent Pricing",
    geoLabel: "Nearest to Me",
    geoActive: "Location Active",
    adminBtnLabel: "Hospital Portal",
    heroBadge: "⚡ Live Emergency Bed Availability & Pricing in Egypt",
    heroTitle: "Check Empty Beds & Prices Before You Move",
    heroDesc: "Search by hospital, district, or medical insurance, compare hospitals side-by-side, estimate stay costs, or request an emergency bed hold.",
    searchPlaceholder: "Search hospital name, district, or specialty (e.g., Dar Al Fouad, 57357, Maadi...)",
    presetIcu: "ICU Available Now",
    presetNicu: "NICU Incubators",
    presetFree: "Free / State-Funded",
    presetFav: "Favorites",
    statHospitalsLabel: "Matching Hospitals",
    statIcuLabel: "Available ICU Beds Now",
    statRegularLabel: "Available Regular Rooms",
    statVentilatorsLabel: "Available Ventilators",
    lblGov: "Governorate",
    lblType: "Hospital Type",
    lblSpecialty: "Medical Specialty",
    lblInsurance: "Medical Insurance",
    lblDept: "Department / Room",
    lblMaxPrice: "Max Nightly Rate",
    lblSort: "Sort By",
    availOnlyLabel: "Show only hospitals with available beds in selected department",
    viewGrid: "Cards",
    viewMap: "Map",
    btnReset: "Reset",
    btnCompareNow: "Compare Now",
    btnClear: "Clear",
    compareBarTitle: "⚖️ Compare Hospitals:",
    allGovs: "All Governorates",
    allSpecs: "All Specialties",
    allIns: "All Insurance Providers",
    detailsBtn: "Details & Bed Hold",
    compareBtn: "⚖️ Compare",
    comparedBtn: "✓ Selected",
    freeText: "Free",
    egp: "EGP",
    perNight: "/ night",
    km: "km",
    minAgo: "m ago",
    available: "avail of",
    full: "Full (0 avail)"
  }
};

const elements = {
  searchInput: document.getElementById("searchInput"),
  govFilter: document.getElementById("govFilter"),
  typeFilter: document.getElementById("typeFilter"),
  specialtyFilter: document.getElementById("specialtyFilter"),
  insuranceFilter: document.getElementById("insuranceFilter"),
  deptFilter: document.getElementById("deptFilter"),
  priceRange: document.getElementById("priceRange"),
  priceValue: document.getElementById("priceValue"),
  availableOnly: document.getElementById("availableOnly"),
  sortBy: document.getElementById("sortBy"),
  distanceSortOption: document.getElementById("distanceSortOption"),
  resetBtn: document.getElementById("resetBtn"),
  resultsCount: document.getElementById("resultsCount"),
  hospitalsGrid: document.getElementById("hospitalsGrid"),
  mapSection: document.getElementById("mapSection"),
  gridViewBtn: document.getElementById("gridViewBtn"),
  mapViewBtn: document.getElementById("mapViewBtn"),
  statHospitals: document.getElementById("statHospitals"),
  statIcu: document.getElementById("statIcu"),
  statRegular: document.getElementById("statRegular"),
  statVentilators: document.getElementById("statVentilators"),
  favCount: document.getElementById("favCount"),
  geoBtn: document.getElementById("geoBtn"),
  geoLabel: document.getElementById("geoLabel"),
  langToggle: document.getElementById("langToggle"),
  langLabel: document.getElementById("langLabel"),
  themeToggle: document.getElementById("themeToggle"),
  themeIcon: document.getElementById("themeIcon"),
  themeLabel: document.getElementById("themeLabel"),
  adminOpenBtn: document.getElementById("adminOpenBtn"),
  compareBar: document.getElementById("compareBar"),
  compareCountText: document.getElementById("compareCountText"),
  openCompareBtn: document.getElementById("openCompareBtn"),
  clearCompareBtn: document.getElementById("clearCompareBtn"),
  detailModal: document.getElementById("detailModal"),
  detailContent: document.getElementById("detailContent"),
  compareModal: document.getElementById("compareModal"),
  compareContent: document.getElementById("compareContent"),
  adminModal: document.getElementById("adminModal"),
  adminHospitalSelect: document.getElementById("adminHospitalSelect"),
  adminDeptsContainer: document.getElementById("adminDeptsContainer")
};

function t(key) {
  return I18N[currentLang][key] || key;
}

function getHospName(h) {
  return currentLang === "en" && h.name_en ? h.name_en : h.name;
}

function getHospLocation(h) {
  if (currentLang === "en" && h.gov_en && h.district_en) return `${h.gov_en} - ${h.district_en}`;
  return `${h.governorate} - ${h.district}`;
}

function getHospType(h) {
  return currentLang === "en" && h.type_en ? h.type_en : h.type;
}

function getDeptLabel(d) {
  return currentLang === "en" && d.label_en ? d.label_en : d.label;
}

// Language & Direction Switching
function applyLanguage(lang) {
  currentLang = lang;
  localStorage.setItem("ehr_lang", lang);
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  elements.langLabel.textContent = lang === "ar" ? "EN" : "عربي";

  document.getElementById("brandTitle").textContent = t("brandTitle");
  document.getElementById("brandSubtitle").textContent = t("brandSubtitle");
  elements.geoLabel.textContent = userLocation ? t("geoActive") : t("geoLabel");
  document.getElementById("adminBtnLabel").textContent = t("adminBtnLabel");
  document.getElementById("heroBadge").textContent = t("heroBadge");
  document.getElementById("heroTitle").textContent = t("heroTitle");
  document.getElementById("heroDesc").textContent = t("heroDesc");
  elements.searchInput.placeholder = t("searchPlaceholder");
  document.getElementById("statHospitalsLabel").textContent = t("statHospitalsLabel");
  document.getElementById("statIcuLabel").textContent = t("statIcuLabel");
  document.getElementById("statRegularLabel").textContent = t("statRegularLabel");
  document.getElementById("statVentilatorsLabel").textContent = t("statVentilatorsLabel");
  document.getElementById("availOnlyLabel").textContent = t("availOnlyLabel");
  document.getElementById("compareBarTitle").textContent = t("compareBarTitle");

  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const k = el.getAttribute("data-i18n");
    if (I18N[lang][k]) el.textContent = I18N[lang][k];
  });

  if (elements.govFilter.options[0]) elements.govFilter.options[0].textContent = t("allGovs");
  if (elements.specialtyFilter.options[0]) elements.specialtyFilter.options[0].textContent = t("allSpecs");
  if (elements.insuranceFilter.options[0]) elements.insuranceFilter.options[0].textContent = t("allIns");

  const theme = document.documentElement.getAttribute("data-theme") || "dark";
  applyTheme(theme);
  updatePriceBadge();
  renderAll();
}

elements.langToggle.addEventListener("click", () => {
  applyLanguage(currentLang === "ar" ? "en" : "ar");
});

// Theme Handling
function initTheme() {
  const savedTheme = localStorage.getItem("ehr_theme");
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  applyTheme(savedTheme || (prefersDark ? "dark" : "light"));
}

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem("ehr_theme", theme);
  elements.themeIcon.textContent = theme === "dark" ? "☀️" : "🌙";
  if (currentLang === "en") {
    elements.themeLabel.textContent = theme === "dark" ? "Light Mode" : "Dark Mode";
  } else {
    elements.themeLabel.textContent = theme === "dark" ? "الوضع النهاري" : "الوضع الليلي";
  }
}

elements.themeToggle.addEventListener("click", () => {
  const current = document.documentElement.getAttribute("data-theme");
  applyTheme(current === "dark" ? "light" : "dark");
});

// Populate Filters
function populateFilters() {
  const govs = [...new Set(hospitals.map((h) => h.governorate))];
  govs.forEach((gov) => {
    const opt = document.createElement("option");
    opt.value = gov;
    opt.textContent = gov;
    elements.govFilter.appendChild(opt);
  });

  const specialties = [...new Set(hospitals.flatMap((h) => h.specialties || []))];
  specialties.forEach((spec) => {
    const opt = document.createElement("option");
    opt.value = spec;
    opt.textContent = spec;
    elements.specialtyFilter.appendChild(opt);
  });

  const insurances = [...new Set(hospitals.flatMap((h) => h.insurance || []))].sort();
  insurances.forEach((ins) => {
    const opt = document.createElement("option");
    opt.value = ins;
    opt.textContent = ins;
    elements.insuranceFilter.appendChild(opt);
  });
}

// Helpers
function formatPrice(egp) {
  if (egp === 0) return t("freeText");
  if (egp === undefined || egp === null) return "-";
  return `${egp.toLocaleString("en-US")} ${t("egp")} ${t("perNight")}`;
}

function formatMoney(egp) {
  if (egp === 0) return t("freeText");
  return `${egp.toLocaleString("en-US")} ${t("egp")}`;
}

function bedStatusClass(count) {
  if (count === 0) return "beds-none";
  if (count <= 2) return "beds-low";
  return "beds-ok";
}

function calcDistanceKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function updateStats(list) {
  elements.statHospitals.textContent = list.length;
  elements.statIcu.textContent = list.reduce((sum, h) => sum + (h.departments.icu?.available || 0), 0);
  elements.statRegular.textContent = list.reduce((sum, h) => sum + (h.departments.regular?.available || 0), 0);
  elements.statVentilators.textContent = list.reduce((sum, h) => sum + (h.ventilatorsAvailable || 0), 0);
  elements.favCount.textContent = favorites.size;
}

function updatePriceBadge() {
  const val = Number(elements.priceRange.value);
  if (val === 0) {
    elements.priceValue.textContent = currentLang === "en" ? "Free only" : "مجاني فقط";
  } else {
    elements.priceValue.textContent = `${val.toLocaleString("en-US")} ${t("egp")}`;
  }
}

// Geolocation
elements.geoBtn.addEventListener("click", () => {
  if (!navigator.geolocation) {
    alert("متصفحك لا يدعم تحديد الموقع الجغرافي.");
    return;
  }
  elements.geoLabel.textContent = currentLang === "en" ? "Locating..." : "جاري التحديد...";
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      userLocation = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      elements.geoLabel.textContent = t("geoActive");
      elements.distanceSortOption.disabled = false;
      elements.distanceSortOption.textContent = currentLang === "en" ? "Nearest to Me" : "الأقرب لموقعي";
      elements.sortBy.value = "distance_asc";
      renderAll();
    },
    () => {
      elements.geoLabel.textContent = t("geoLabel");
      alert(currentLang === "en" ? "Could not access location." : "تعذّر الحصول على موقعك. تأكد من السماح بالوصول للموقع.");
    },
    { timeout: 8000 }
  );
});

// Presets
document.querySelectorAll(".preset-chip").forEach((chip) => {
  chip.addEventListener("click", () => {
    const preset = chip.dataset.preset;
    if (activePreset === preset) {
      activePreset = null;
      chip.classList.remove("active");
    } else {
      document.querySelectorAll(".preset-chip").forEach((c) => c.classList.remove("active"));
      activePreset = preset;
      chip.classList.add("active");
      if (preset === "icu_now") {
        elements.deptFilter.value = "icu";
        elements.availableOnly.checked = true;
      } else if (preset === "nicu_now") {
        elements.deptFilter.value = "nicu";
        elements.availableOnly.checked = true;
      }
    }
    renderAll();
  });
});

// Filtering & Sorting
function getFilteredHospitals() {
  const query = elements.searchInput.value.trim().toLowerCase();
  const gov = elements.govFilter.value;
  const type = elements.typeFilter.value;
  const specialty = elements.specialtyFilter.value;
  const insurance = elements.insuranceFilter.value;
  const deptKey = elements.deptFilter.value;
  const maxPrice = Number(elements.priceRange.value);
  const onlyAvail = elements.availableOnly.checked;
  const sort = elements.sortBy.value;

  let filtered = hospitals.filter((h) => {
    const matchesQuery =
      !query ||
      h.name.toLowerCase().includes(query) ||
      (h.name_en && h.name_en.toLowerCase().includes(query)) ||
      h.district.toLowerCase().includes(query) ||
      (h.district_en && h.district_en.toLowerCase().includes(query)) ||
      h.governorate.toLowerCase().includes(query) ||
      (h.gov_en && h.gov_en.toLowerCase().includes(query)) ||
      (h.specialties || []).some((s) => s.toLowerCase().includes(query));

    const matchesGov = gov === "all" || h.governorate === gov;
    const matchesType = type === "all" || h.type === type;
    const matchesSpec = specialty === "all" || (h.specialties || []).includes(specialty);
    const matchesIns = insurance === "all" || (h.insurance || []).includes(insurance);

    const targetDept = h.departments[deptKey];
    const matchesAvail = !onlyAvail || (targetDept && targetDept.available > 0);
    const matchesPrice = !targetDept || targetDept.price <= maxPrice;

    let matchesPreset = true;
    if (activePreset === "free") matchesPreset = Boolean(h.stateFunded);
    if (activePreset === "favorites") matchesPreset = favorites.has(h.id);
    if (activePreset === "icu_now") matchesPreset = (h.departments.icu?.available || 0) > 0;
    if (activePreset === "nicu_now") matchesPreset = (h.departments.nicu?.available || 0) > 0;

    return matchesQuery && matchesGov && matchesType && matchesSpec && matchesIns && matchesAvail && matchesPrice && matchesPreset;
  });

  filtered.sort((a, b) => {
    if (sort === "distance_asc" && userLocation) {
      const distA = calcDistanceKm(userLocation.lat, userLocation.lng, a.lat, a.lng);
      const distB = calcDistanceKm(userLocation.lat, userLocation.lng, b.lat, b.lng);
      return distA - distB;
    }
    if (sort === "price_asc") {
      return (a.departments[deptKey]?.price ?? 999999) - (b.departments[deptKey]?.price ?? 999999);
    }
    if (sort === "beds_desc") {
      return (b.departments[deptKey]?.available || 0) - (a.departments[deptKey]?.available || 0);
    }
    if (sort === "rating_desc") {
      return (b.rating || 0) - (a.rating || 0);
    }
    return a.lastUpdatedMinutes - b.lastUpdatedMinutes;
  });

  return filtered;
}

// Favorites & Compare Actions
window.toggleFavorite = function (id) {
  if (favorites.has(id)) favorites.delete(id);
  else favorites.add(id);
  localStorage.setItem("ehr_favorites", JSON.stringify([...favorites]));
  renderAll();
};

window.toggleCompare = function (id) {
  if (compareList.includes(id)) {
    compareList = compareList.filter((item) => item !== id);
  } else {
    if (compareList.length >= 3) {
      alert(currentLang === "en" ? "You can compare up to 3 hospitals." : "تقدر تقارن بين 3 مستشفيات كحد أقصى في نفس الوقت.");
      return;
    }
    compareList.push(id);
  }
  updateCompareBar();
  renderHospitals();
};

function updateCompareBar() {
  if (compareList.length === 0) {
    elements.compareBar.classList.add("hidden");
    return;
  }
  elements.compareBar.classList.remove("hidden");
  elements.compareCountText.textContent =
    currentLang === "en" ? `${compareList.length} / 3 selected` : `${compareList.length} / 3 مختارة`;
  elements.openCompareBtn.disabled = compareList.length < 2;
}

elements.clearCompareBtn.addEventListener("click", () => {
  compareList = [];
  updateCompareBar();
  renderHospitals();
});

elements.openCompareBtn.addEventListener("click", () => {
  const selected = compareList.map((id) => hospitals.find((h) => h.id === id)).filter(Boolean);
  if (selected.length < 2) return;

  const headers = selected.map((h) => `<th>${getHospName(h)}</th>`).join("");
  const row = (label, fn) => `<tr><td><strong>${label}</strong></td>${selected.map((h) => `<td>${fn(h)}</td>`).join("")}</tr>`;

  elements.compareContent.innerHTML = `
    <div class="modal-header">
      <div>
        <h2>${currentLang === "en" ? "⚖️ Hospital Comparison" : "⚖️ مقارنة المستشفيات"}</h2>
        <p style="color: var(--text-muted); font-size: 0.88rem;">${currentLang === "en" ? "Side-by-side bed availability & pricing" : "مقارنة سريعة للأسرّة الفاضية والأسعار والتجهيزات"}</p>
      </div>
      <button class="close-btn" onclick="closeModal('compareModal')">✕</button>
    </div>
    <div style="overflow-x: auto;">
      <table class="detail-table">
        <thead><tr><th>${currentLang === "en" ? "Criteria" : "المعيار"}</th>${headers}</tr></thead>
        <tbody>
          ${row(currentLang === "en" ? "Location" : "المحافظة / المنطقة", (h) => getHospLocation(h))}
          ${row(currentLang === "en" ? "Type & Rating" : "النوع والتقييم", (h) => `${getHospType(h)} • ★ ${h.rating}`)}
          ${row("ICU", (h) => h.departments.icu ? `${h.departments.icu.available} — ${formatMoney(h.departments.icu.price)}` : "-")}
          ${row("Deposit (ICU)", (h) => h.departments.icu ? formatMoney(h.departments.icu.deposit) : "-")}
          ${row(currentLang === "en" ? "Regular Room" : "غرفة عادية فردية", (h) => h.departments.regular ? `${h.departments.regular.available} — ${formatMoney(h.departments.regular.price)}` : "-")}
          ${row("NICU", (h) => h.departments.nicu ? `${h.departments.nicu.available} — ${formatMoney(h.departments.nicu.price)}` : "-")}
          ${row(currentLang === "en" ? "Ventilators" : "أجهزة التنفس الصناعي", (h) => `${h.ventilatorsAvailable}`)}
          ${row(currentLang === "en" ? "ER Fee" : "رسوم الطوارئ", (h) => formatMoney(h.erFee))}
          ${row(currentLang === "en" ? "Insurance" : "شركات التأمين", (h) => h.insurance.slice(0, 4).join(", "))}
        </tbody>
      </table>
    </div>
  `;
  elements.compareModal.classList.add("open");
});

// Render Cards
function renderHospitals() {
  const deptKey = elements.deptFilter.value;
  const list = getFilteredHospitals();
  updateStats(list);
  elements.resultsCount.textContent =
    currentLang === "en" ? `Found ${list.length} hospitals` : `تم العثور على ${list.length} مستشفى`;

  if (list.length === 0) {
    elements.hospitalsGrid.innerHTML = `
      <div class="empty-state">
        <h3>${currentLang === "en" ? "No matching hospitals found" : "مفيش مستشفيات مطابقة للبحث ده دلوقتي"}</h3>
        <p>${currentLang === "en" ? "Try increasing the max nightly price or changing filters." : "جرّب تزوّد الحد الأقصى للسعر أو تغيّر الفلاتر."}</p>
      </div>
    `;
    return;
  }

  elements.hospitalsGrid.innerHTML = list
    .map((h) => {
      const deptEntries = Object.entries(h.departments).filter(([, d]) => d.total > 0);
      const priorityKeys = [deptKey, "icu", "regular", "intermediate", "nicu"];
      const orderedEntries = [
        ...deptEntries.filter(([k]) => priorityKeys.includes(k)),
        ...deptEntries.filter(([k]) => !priorityKeys.includes(k))
      ].slice(0, 4);

      const deptsHtml = orderedEntries
        .map(([key, d]) => {
          const isHighlight = key === deptKey ? "highlight" : "";
          const statusCls = bedStatusClass(d.available);
          const bedText = d.available > 0 ? `${d.available} ${t("available")} ${d.total}` : t("full");
          return `
            <div class="dept-item ${isHighlight}">
              <div class="dept-name">${getDeptLabel(d)}</div>
              <div class="dept-beds ${statusCls}">${bedText}</div>
              <div class="dept-price">${formatPrice(d.price)}</div>
            </div>
          `;
        })
        .join("");

      const isFav = favorites.has(h.id);
      const isComp = compareList.includes(h.id);
      const distBadge = userLocation
        ? `<span class="distance-pill">📏 ${calcDistanceKm(userLocation.lat, userLocation.lng, h.lat, h.lng).toFixed(1)} ${t("km")}</span>`
        : "";

      return `
        <article class="hospital-card">
          <div class="card-top-actions">
            <span class="badge badge-type">${getHospType(h)}</span>
            <div class="card-mini-actions">
              <button class="icon-btn ${isComp ? "active" : ""}" onclick="toggleCompare('${h.id}')">
                ${isComp ? t("comparedBtn") : t("compareBtn")}
              </button>
              <button class="icon-btn ${isFav ? "fav-active" : ""}" onclick="toggleFavorite('${h.id}')" title="Favorite">
                ${isFav ? "❤️" : "🤍"}
              </button>
            </div>
          </div>

          <div>
            <h3 class="hospital-name">${getHospName(h)}</h3>
            <div class="hospital-meta">
              <span>📍 ${getHospLocation(h)}</span>
              <span class="rating-pill">★ ${h.rating} (${h.reviewsCount})</span>
              ${distBadge}
            </div>
          </div>

          <div class="quick-info-strip">
            <span class="quick-chip">🫁 ${currentLang === "en" ? "Ventilators" : "تنفس صناعي"}: <strong>${h.ventilatorsAvailable}</strong></span>
            <span class="quick-chip">🚑 ${currentLang === "en" ? "ER" : "طوارئ"}: <strong>${formatMoney(h.erFee)}</strong></span>
            ${h.stateFunded ? `<span class="quick-chip">🏛️ ${currentLang === "en" ? "State / Free" : "نفقة دولة / مجاني"}</span>` : ""}
          </div>

          <div class="dept-list">${deptsHtml}</div>

          <div class="insurance-tags">
            ${h.insurance.slice(0, 3).map((ins) => `<span class="ins-tag">${ins}</span>`).join("")}
            ${h.insurance.length > 3 ? `<span class="ins-tag">+${h.insurance.length - 3}</span>` : ""}
          </div>

          <div class="card-footer">
            <span class="badge badge-fresh">⏱ ${h.lastUpdatedMinutes} ${t("minAgo")}</span>
            <button class="btn btn-primary" onclick="openDetailModal('${h.id}')">${t("detailsBtn")}</button>
          </div>
        </article>
      `;
    })
    .join("");
}

// Map View (Leaflet)
function renderMap() {
  if (typeof L === "undefined") return;
  if (!leafletMap) {
    leafletMap = L.map("hospitalsMap").setView([30.0444, 31.2357], 6);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors"
    }).addTo(leafletMap);
    mapMarkersLayer = L.layerGroup().addTo(leafletMap);
  }
  mapMarkersLayer.clearLayers();
  const list = getFilteredHospitals();
  const bounds = [];

  list.forEach((h) => {
    if (!h.lat || !h.lng) return;
    bounds.push([h.lat, h.lng]);
    const icuText = h.departments.icu
      ? `ICU: ${h.departments.icu.available} (${formatMoney(h.departments.icu.price)})`
      : "";
    const marker = L.marker([h.lat, h.lng]).addTo(mapMarkersLayer);
    marker.bindPopup(`
      <div style="font-family: Cairo, sans-serif; text-align: ${currentLang === "ar" ? "right" : "left"}; min-width: 190px;">
        <strong>${getHospName(h)}</strong><br/>
        <small>${getHospLocation(h)}</small><br/>
        <span style="color: #0284c7; font-weight: bold;">${icuText}</span><br/>
        <button onclick="openDetailModal('${h.id}')" style="margin-top:6px; padding:4px 10px; background:#0ea5e9; color:#fff; border:none; border-radius:6px; cursor:pointer; font-family:inherit;">${t("detailsBtn")}</button>
      </div>
    `);
  });

  if (bounds.length > 0) leafletMap.fitBounds(bounds, { padding: [30, 30], maxZoom: 12 });
  setTimeout(() => leafletMap.invalidateSize(), 120);
}

elements.gridViewBtn.addEventListener("click", () => {
  currentView = "grid";
  elements.gridViewBtn.classList.add("active");
  elements.mapViewBtn.classList.remove("active");
  elements.mapSection.classList.add("hidden");
  elements.hospitalsGrid.classList.remove("hidden");
});

elements.mapViewBtn.addEventListener("click", () => {
  currentView = "map";
  elements.mapViewBtn.classList.add("active");
  elements.gridViewBtn.classList.remove("active");
  elements.mapSection.classList.remove("hidden");
  elements.hospitalsGrid.classList.add("hidden");
  renderMap();
});

function renderAll() {
  renderHospitals();
  if (currentView === "map") renderMap();
}

// Rich Detail Modal + Cost Estimator + Emergency Bed Hold Request
window.openDetailModal = function (id) {
  const h = hospitals.find((item) => item.id === id);
  if (!h) return;

  const deptEntries = Object.entries(h.departments).filter(([, d]) => d.total > 0);
  const rows = deptEntries
    .map(
      ([, d]) => `
      <tr>
        <td><strong>${getDeptLabel(d)}</strong></td>
        <td class="${bedStatusClass(d.available)}"><strong>${d.available}</strong> / ${d.total}</td>
        <td>${formatMoney(d.price)}</td>
        <td>${formatMoney(d.deposit)}</td>
      </tr>
    `
    )
    .join("");

  const deptOptions = deptEntries
    .map(([key, d]) => `<option value="${key}">${getDeptLabel(d)} (${formatMoney(d.price)})</option>`)
    .join("");

  const shareText = encodeURIComponent(
    `${getHospName(h)}\n📍 ${h.address}\n🛏️ ICU: ${h.departments.icu?.available ?? 0} (${formatMoney(h.departments.icu?.price ?? 0)})\n📞 ${h.phone}\n🗺️ ${h.mapsUrl}`
  );

  elements.detailContent.innerHTML = `
    <div class="modal-header">
      <div>
        <h2>${getHospName(h)}</h2>
        <p style="color: var(--text-muted); font-size: 0.9rem;">📍 ${currentLang === "en" && h.address_en ? h.address_en : h.address} • <span class="rating-pill">★ ${h.rating} (${h.reviewsCount})</span></p>
      </div>
      <button class="close-btn" onclick="closeModal('detailModal')">✕</button>
    </div>

    <div class="detail-section" style="margin-top: 0; padding-top: 0; border-top: none;">
      <h4>🛏️ ${currentLang === "en" ? "Beds & Nightly Pricing" : "الأسرّة المتاحة والأسعار لكل قسم"}</h4>
      <table class="detail-table">
        <thead>
          <tr>
            <th>${currentLang === "en" ? "Department" : "القسم / الغرفة"}</th>
            <th>${currentLang === "en" ? "Available" : "الفاضي"}</th>
            <th>${currentLang === "en" ? "Nightly Rate" : "سعر الليلة"}</th>
            <th>${currentLang === "en" ? "Deposit" : "التأمين"}</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>

    <div class="detail-section">
      <h4>🧮 ${currentLang === "en" ? "Estimated Stay Cost Calculator" : "حاسبة التكلفة التقديرية قبل ما تروح"}</h4>
      <div class="estimator-box">
        <div class="filters-grid">
          <div class="filter-group">
            <label for="estDept">${currentLang === "en" ? "Department" : "اختر القسم / الغرفة"}</label>
            <select id="estDept">${deptOptions}</select>
          </div>
          <div class="filter-group">
            <label for="estNights">${currentLang === "en" ? "Expected Nights" : "عدد الليالي المتوقعة"}</label>
            <input type="number" id="estNights" min="1" max="60" value="3" />
          </div>
          <div class="filter-group">
            <label class="checkbox-row" style="padding-top: 24px;">
              <input type="checkbox" id="estCompanion" />
              <span>${currentLang === "en" ? `Companion bed (${formatMoney(h.companionBedPrice)}/night)` : `إضافة سرير مرافق (${formatMoney(h.companionBedPrice)}/ليلة)`}</span>
            </label>
          </div>
        </div>
        <div id="estResult" class="estimator-result"></div>
      </div>
    </div>

    <div class="detail-section">
      <h4>🚨 ${currentLang === "en" ? "Quick Emergency Bed Hold Request" : "طلب حجز سرير مبدئي (أنت في الطريق)"}</h4>
      <form id="bedHoldForm" class="hold-form">
        <div class="filters-grid">
          <div class="filter-group">
            <label for="holdName">${currentLang === "en" ? "Patient / Caller Name" : "اسم المريض أو المرافق"}</label>
            <input type="text" id="holdName" required placeholder="${currentLang === "en" ? "e.g., Karim Ahmed" : "مثلاً: كريم أحمد"}" />
          </div>
          <div class="filter-group">
            <label for="holdPhone">${currentLang === "en" ? "Mobile Number" : "رقم الموبايل للتأكيد"}</label>
            <input type="tel" id="holdPhone" required placeholder="010xxxxxxxx" />
          </div>
          <div class="filter-group">
            <label for="holdDept">${currentLang === "en" ? "Requested Room" : "القسم المطلوب"}</label>
            <select id="holdDept">${deptOptions}</select>
          </div>
        </div>
        <div style="margin-top: 12px; display: flex; gap: 10px; align-items: center; flex-wrap: wrap;">
          <button type="submit" class="btn btn-primary">📩 ${currentLang === "en" ? "Submit Bed Hold Request" : "تأكيد طلب الحجز المبدئي"}</button>
        </div>
        <div id="holdConfirmation" class="hold-confirmation hidden"></div>
      </form>
    </div>

    <div class="detail-section">
      <h4>💰 ${currentLang === "en" ? "Additional Fees & Payment" : "التكاليف الإضافية وطرق الدفع"}</h4>
      <div class="info-grid">
        <div class="info-box"><span>${currentLang === "en" ? "ER / File Fee" : "رسوم فتح ملف / طوارئ"}</span><strong>${formatMoney(h.erFee)}</strong></div>
        <div class="info-box"><span>${currentLang === "en" ? "Companion Bed" : "سعر سرير المرافق / ليلة"}</span><strong>${formatMoney(h.companionBedPrice)}</strong></div>
        <div class="info-box"><span>${currentLang === "en" ? "Payment Methods" : "طرق الدفع المتاحة"}</span><strong>${(h.paymentMethods || []).join(" • ")}</strong></div>
      </div>
    </div>

    <div class="detail-section">
      <h4>🩺 ${currentLang === "en" ? "Specialties & Equipment" : "التخصصات والتجهيزات الطبية"}</h4>
      <div class="info-grid" style="margin-bottom: 10px;">
        <div class="info-box"><span>${currentLang === "en" ? "Available Ventilators" : "أجهزة تنفس صناعي متاحة"}</span><strong>${h.ventilatorsAvailable}</strong></div>
        <div class="info-box"><span>${currentLang === "en" ? "Visiting Hours" : "مواعيد الزيارة"}</span><strong>${h.visitingHours}</strong></div>
      </div>
      <div class="insurance-tags" style="margin-bottom: 8px;">
        ${(h.specialties || []).map((s) => `<span class="ins-tag">${s}</span>`).join("")}
      </div>
      <div class="insurance-tags">
        ${(h.amenities || []).map((a) => `<span class="ins-tag">✓ ${a}</span>`).join("")}
      </div>
    </div>

    <div class="detail-section">
      <h4>🛡️ ${currentLang === "en" ? "Accepted Insurance" : "شركات التأمين المتعاقدة"}</h4>
      <div class="insurance-tags">
        ${h.insurance.map((ins) => `<span class="ins-tag">${ins}</span>`).join("")}
      </div>
    </div>

    <div style="display: flex; gap: 10px; margin-top: 20px; flex-wrap: wrap;">
      <a href="hospital.html?id=${h.id}" class="btn btn-primary">📄 ${currentLang === "en" ? "Full Page" : "صفحة المستشفى"}</a>
      <a href="tel:${h.phone}" class="btn">📞 ${h.phone}</a>
      <a href="tel:${h.emergencyPhone}" class="btn">🚑 ${h.emergencyPhone}</a>
      <a href="https://wa.me/?text=${shareText}" target="_blank" rel="noopener noreferrer" class="btn btn-success">💬 WhatsApp</a>
      <a href="${h.mapsUrl}" target="_blank" rel="noopener noreferrer" class="btn">🗺️ ${currentLang === "en" ? "Map" : "الخريطة"}</a>
      <button class="btn" onclick="closeModal('detailModal')">${currentLang === "en" ? "Close" : "إغلاق"}</button>
    </div>
  `;

  // Wire estimator live calculation
  const estDept = document.getElementById("estDept");
  const estNights = document.getElementById("estNights");
  const estCompanion = document.getElementById("estCompanion");
  const estResult = document.getElementById("estResult");

  function updateEstimate() {
    const dept = h.departments[estDept.value];
    const nights = Math.max(1, Number(estNights.value) || 1);
    const companionCost = estCompanion.checked ? h.companionBedPrice * nights : 0;
    const stayTotal = dept.price * nights + companionCost + h.erFee;
    estResult.innerHTML = `
      <div>
        <div style="font-size: 0.85rem;">${currentLang === "en" ? `Estimated Stay (${nights} nights + ER):` : `التكلفة التقديرية للإقامة (${nights} ليالي + الطوارئ):`}</div>
        <strong style="font-size: 1.25rem; color: var(--accent);">${formatMoney(stayTotal)}</strong>
      </div>
      <div>
        <div style="font-size: 0.85rem;">${currentLang === "en" ? "Required Deposit:" : "التأمين المطلوب عند الدخول (Deposit):"}</div>
        <strong style="font-size: 1.05rem;">${formatMoney(dept.deposit)}</strong>
      </div>
    `;
  }

  [estDept, estNights, estCompanion].forEach((el) => {
    el.addEventListener("input", updateEstimate);
    el.addEventListener("change", updateEstimate);
  });
  updateEstimate();

  // Wire bed hold request form
  const holdForm = document.getElementById("bedHoldForm");
  const holdConfirmation = document.getElementById("holdConfirmation");
  holdForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const caller = document.getElementById("holdName").value.trim();
    const phone = document.getElementById("holdPhone").value.trim();
    const dept = h.departments[document.getElementById("holdDept").value];
    const refCode = `SHF-${Math.floor(1000 + Math.random() * 9000)}`;
    const holds = JSON.parse(localStorage.getItem("ehr_holds") || "[]");
    holds.push({ refCode, hospitalId: h.id, caller, phone, dept: dept.label, createdAt: new Date().toISOString() });
    localStorage.setItem("ehr_holds", JSON.stringify(holds));

    holdConfirmation.classList.remove("hidden");
    holdConfirmation.innerHTML =
      currentLang === "en"
        ? `✅ <strong>Hold Request #${refCode}</strong> logged for <strong>${caller}</strong> (${getDeptLabel(dept)}). Please call <a href="tel:${h.emergencyPhone}">${h.emergencyPhone}</a> to confirm on arrival.`
        : `✅ تم تسجيل طلب الحجز المبدئي رقم <strong>#${refCode}</strong> باسم <strong>${caller}</strong> (${getDeptLabel(dept)}). يُرجى الاتصال بـ <a href="tel:${h.emergencyPhone}">${h.emergencyPhone}</a> لتأكيد الوصول.`;
  });

  elements.detailModal.classList.add("open");
};

window.closeModal = function (modalId) {
  document.getElementById(modalId).classList.remove("open");
};

// Hospital Admin Demo Modal
function populateAdminSelect() {
  elements.adminHospitalSelect.innerHTML = hospitals
    .map((h) => `<option value="${h.id}">${getHospName(h)}</option>`)
    .join("");
  renderAdminDepartments();
}

function renderAdminDepartments() {
  const id = elements.adminHospitalSelect.value;
  const h = hospitals.find((item) => item.id === id);
  if (!h) return;

  elements.adminDeptsContainer.innerHTML = Object.entries(h.departments)
    .filter(([, d]) => d.total > 0)
    .map(
      ([key, d]) => `
      <div class="admin-row">
        <div>
          <strong>${getDeptLabel(d)}</strong>
          <div style="font-size: 0.8rem; color: var(--text-muted);">${formatPrice(d.price)}</div>
        </div>
        <div class="admin-controls">
          <button class="qty-btn" onclick="updateBeds('${h.id}', '${key}', -1)">-</button>
          <span style="min-width: 48px; text-align: center; font-weight: 800;">${d.available} / ${d.total}</span>
          <button class="qty-btn" onclick="updateBeds('${h.id}', '${key}', 1)">+</button>
        </div>
      </div>
    `
    )
    .join("");
}

window.updateBeds = function (hospId, deptKey, delta) {
  const h = hospitals.find((item) => item.id === hospId);
  if (!h) return;
  const dept = h.departments[deptKey];
  const nextVal = dept.available + delta;
  if (nextVal < 0 || nextVal > dept.total) return;

  dept.available = nextVal;
  h.lastUpdatedMinutes = 1;
  localStorage.setItem("ehr_hospitals", JSON.stringify(hospitals));
  renderAdminDepartments();
  renderAll();
};

elements.adminOpenBtn.addEventListener("click", () => {
  populateAdminSelect();
  elements.adminModal.classList.add("open");
});

elements.adminHospitalSelect.addEventListener("change", renderAdminDepartments);

[elements.detailModal, elements.compareModal, elements.adminModal].forEach((modal) => {
  modal.addEventListener("click", (e) => {
    if (e.target === modal) modal.classList.remove("open");
  });
});

// Filter Listeners
elements.priceRange.addEventListener("input", () => {
  updatePriceBadge();
  renderAll();
});

[
  elements.searchInput,
  elements.govFilter,
  elements.typeFilter,
  elements.specialtyFilter,
  elements.insuranceFilter,
  elements.deptFilter,
  elements.availableOnly,
  elements.sortBy
].forEach((el) => {
  el.addEventListener("input", renderAll);
  el.addEventListener("change", renderAll);
});

elements.resetBtn.addEventListener("click", () => {
  elements.searchInput.value = "";
  elements.govFilter.value = "all";
  elements.typeFilter.value = "all";
  elements.specialtyFilter.value = "all";
  elements.insuranceFilter.value = "all";
  elements.deptFilter.value = "icu";
  elements.priceRange.value = 12000;
  updatePriceBadge();
  elements.availableOnly.checked = false;
  elements.sortBy.value = "updated";
  activePreset = null;
  document.querySelectorAll(".preset-chip").forEach((c) => c.classList.remove("active"));
  renderAll();
});

// Register PWA Service Worker
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

// Init
initTheme();
populateFilters();
applyLanguage(currentLang);
