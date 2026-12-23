// Versioned data loader
function loadHospitals() {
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
let leafletMap = null;
let mapMarkersLayer = null;

const elements = {
  searchInput: document.getElementById("searchInput"),
  govFilter: document.getElementById("govFilter"),
  typeFilter: document.getElementById("typeFilter"),
  specialtyFilter: document.getElementById("specialtyFilter"),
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
  elements.themeLabel.textContent = theme === "dark" ? "الوضع النهاري" : "الوضع الليلي";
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
}

// Helpers
function formatPrice(egp) {
  if (egp === 0) return "مجاني (علاج مجاني)";
  if (egp === undefined || egp === null) return "غير متاح";
  return `${egp.toLocaleString("en-US")} ج.م / ليلة`;
}

function formatMoney(egp) {
  if (egp === 0) return "مجاني";
  return `${egp.toLocaleString("en-US")} ج.م`;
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

// Geolocation
elements.geoBtn.addEventListener("click", () => {
  if (!navigator.geolocation) {
    alert("متصفحك لا يدعم تحديد الموقع الجغرافي.");
    return;
  }
  elements.geoBtn.textContent = "⏳ جاري تحديد موقعك...";
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      userLocation = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      elements.geoBtn.textContent = "✅ تم تحديد موقعك";
      elements.distanceSortOption.disabled = false;
      elements.distanceSortOption.textContent = "الأقرب لموقعي";
      elements.sortBy.value = "distance_asc";
      renderAll();
    },
    () => {
      elements.geoBtn.textContent = "📍 الأقرب لموقعي";
      alert("تعذّر الحصول على موقعك. تأكد من السماح بالوصول للموقع.");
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
  const deptKey = elements.deptFilter.value;
  const maxPrice = Number(elements.priceRange.value);
  const onlyAvail = elements.availableOnly.checked;
  const sort = elements.sortBy.value;

  let filtered = hospitals.filter((h) => {
    const matchesQuery =
      !query ||
      h.name.toLowerCase().includes(query) ||
      h.district.toLowerCase().includes(query) ||
      h.governorate.toLowerCase().includes(query) ||
      (h.specialties || []).some((s) => s.toLowerCase().includes(query));

    const matchesGov = gov === "all" || h.governorate === gov;
    const matchesType = type === "all" || h.type === type;
    const matchesSpec = specialty === "all" || (h.specialties || []).includes(specialty);

    const targetDept = h.departments[deptKey];
    const matchesAvail = !onlyAvail || (targetDept && targetDept.available > 0);
    const matchesPrice = !targetDept || targetDept.price <= maxPrice;

    let matchesPreset = true;
    if (activePreset === "free") matchesPreset = Boolean(h.stateFunded);
    if (activePreset === "favorites") matchesPreset = favorites.has(h.id);
    if (activePreset === "icu_now") matchesPreset = (h.departments.icu?.available || 0) > 0;
    if (activePreset === "nicu_now") matchesPreset = (h.departments.nicu?.available || 0) > 0;

    return matchesQuery && matchesGov && matchesType && matchesSpec && matchesAvail && matchesPrice && matchesPreset;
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
      alert("تقدر تقارن بين 3 مستشفيات كحد أقصى في نفس الوقت.");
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
  elements.compareCountText.textContent = `${compareList.length} / 3 مختارة`;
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

  const headers = selected.map((h) => `<th>${h.name}</th>`).join("");
  const row = (label, fn) => `<tr><td><strong>${label}</strong></td>${selected.map((h) => `<td>${fn(h)}</td>`).join("")}</tr>`;

  elements.compareContent.innerHTML = `
    <div class="modal-header">
      <div>
        <h2>⚖️ مقارنة المستشفيات</h2>
        <p style="color: var(--text-muted); font-size: 0.88rem;">مقارنة سريعة للأسرّة الفاضية والأسعار والتجهيزات</p>
      </div>
      <button class="close-btn" onclick="closeModal('compareModal')">✕</button>
    </div>
    <div style="overflow-x: auto;">
      <table class="detail-table">
        <thead><tr><th>المعيار</th>${headers}</tr></thead>
        <tbody>
          ${row("المحافظة / المنطقة", (h) => `${h.governorate} - ${h.district}`)}
          ${row("النوع والتقييم", (h) => `${h.type} • ★ ${h.rating}`)}
          ${row("العناية المركزة (ICU)", (h) => h.departments.icu ? `${h.departments.icu.available} متاح — ${formatMoney(h.departments.icu.price)}` : "غير متاح")}
          ${row("تأمين العناية (Deposit)", (h) => h.departments.icu ? formatMoney(h.departments.icu.deposit) : "-")}
          ${row("غرفة عادية فردية", (h) => h.departments.regular ? `${h.departments.regular.available} متاح — ${formatMoney(h.departments.regular.price)}` : "غير متاح")}
          ${row("حضّانات الأطفال", (h) => h.departments.nicu ? `${h.departments.nicu.available} متاح — ${formatMoney(h.departments.nicu.price)}` : "غير متاح")}
          ${row("أجهزة التنفس الصناعي", (h) => `${h.ventilatorsAvailable} متاح`)}
          ${row("رسوم الطوارئ", (h) => formatMoney(h.erFee))}
          ${row("شركات التأمين", (h) => h.insurance.slice(0, 4).join("، "))}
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
  elements.resultsCount.textContent = `تم العثور على ${list.length} مستشفى`;

  if (list.length === 0) {
    elements.hospitalsGrid.innerHTML = `
      <div class="empty-state">
        <h3>مفيش مستشفيات مطابقة للبحث ده دلوقتي</h3>
        <p>جرّب تزوّد الحد الأقصى للسعر أو تغيّر الفلاتر.</p>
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
          const bedText = d.available > 0 ? `${d.available} متاح من ${d.total}` : "مكتمل (0 متاح)";
          return `
            <div class="dept-item ${isHighlight}">
              <div class="dept-name">${d.label}</div>
              <div class="dept-beds ${statusCls}">${bedText}</div>
              <div class="dept-price">${formatPrice(d.price)}</div>
            </div>
          `;
        })
        .join("");

      const isFav = favorites.has(h.id);
      const isComp = compareList.includes(h.id);
      const distBadge = userLocation
        ? `<span class="distance-pill">📏 ${calcDistanceKm(userLocation.lat, userLocation.lng, h.lat, h.lng).toFixed(1)} كم</span>`
        : "";

      return `
        <article class="hospital-card">
          <div class="card-top-actions">
            <span class="badge badge-type">${h.type}</span>
            <div class="card-mini-actions">
              <button class="icon-btn ${isComp ? "active" : ""}" onclick="toggleCompare('${h.id}')">
                ${isComp ? "✓ للمقارنة" : "⚖️ قارن"}
              </button>
              <button class="icon-btn ${isFav ? "fav-active" : ""}" onclick="toggleFavorite('${h.id}')" title="حفظ في المفضلة">
                ${isFav ? "❤️" : "🤍"}
              </button>
            </div>
          </div>

          <div>
            <h3 class="hospital-name">${h.name}</h3>
            <div class="hospital-meta">
              <span>📍 ${h.governorate} - ${h.district}</span>
              <span class="rating-pill">★ ${h.rating} (${h.reviewsCount})</span>
              ${distBadge}
            </div>
          </div>

          <div class="quick-info-strip">
            <span class="quick-chip">🫁 تنفس صناعي: <strong>${h.ventilatorsAvailable}</strong></span>
            <span class="quick-chip">🚑 طوارئ: <strong>${formatMoney(h.erFee)}</strong></span>
            ${h.stateFunded ? `<span class="quick-chip">🏛️ نفقة دولة / مجاني</span>` : ""}
          </div>

          <div class="dept-list">${deptsHtml}</div>

          <div class="insurance-tags">
            ${h.insurance.slice(0, 3).map((ins) => `<span class="ins-tag">${ins}</span>`).join("")}
            ${h.insurance.length > 3 ? `<span class="ins-tag">+${h.insurance.length - 3}</span>` : ""}
          </div>

          <div class="card-footer">
            <span class="badge badge-fresh">⏱ منذ ${h.lastUpdatedMinutes} د</span>
            <button class="btn btn-primary" onclick="openDetailModal('${h.id}')">التفاصيل وحاسبة التكلفة</button>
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
      ? `العناية: ${h.departments.icu.available} متاح (${formatMoney(h.departments.icu.price)})`
      : "";
    const marker = L.marker([h.lat, h.lng]).addTo(mapMarkersLayer);
    marker.bindPopup(`
      <div style="font-family: Cairo, sans-serif; text-align: right; min-width: 190px;">
        <strong>${h.name}</strong><br/>
        <small>${h.governorate} - ${h.district}</small><br/>
        <span style="color: #0284c7; font-weight: bold;">${icuText}</span><br/>
        <button onclick="openDetailModal('${h.id}')" style="margin-top:6px; padding:4px 10px; background:#0ea5e9; color:#fff; border:none; border-radius:6px; cursor:pointer; font-family:inherit;">عرض التفاصيل</button>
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

// Rich Detail Modal + Cost Estimator + Share
window.openDetailModal = function (id) {
  const h = hospitals.find((item) => item.id === id);
  if (!h) return;

  const deptEntries = Object.entries(h.departments).filter(([, d]) => d.total > 0);
  const rows = deptEntries
    .map(
      ([, d]) => `
      <tr>
        <td><strong>${d.label}</strong></td>
        <td class="${bedStatusClass(d.available)}"><strong>${d.available}</strong> / ${d.total}</td>
        <td>${formatMoney(d.price)}</td>
        <td>${formatMoney(d.deposit)}</td>
      </tr>
    `
    )
    .join("");

  const deptOptions = deptEntries
    .map(([key, d]) => `<option value="${key}">${d.label} (${formatMoney(d.price)} / ليلة)</option>`)
    .join("");

  const shareText = encodeURIComponent(
    `${h.name}\n📍 ${h.address}\n🛏️ العناية المركزة: ${h.departments.icu?.available ?? 0} سرير متاح (${formatMoney(h.departments.icu?.price ?? 0)} / ليلة)\n📞 الخط الساخن: ${h.phone}\n🗺️ الخريطة: ${h.mapsUrl}`
  );

  elements.detailContent.innerHTML = `
    <div class="modal-header">
      <div>
        <h2>${h.name}</h2>
        <p style="color: var(--text-muted); font-size: 0.9rem;">📍 ${h.address} • <span class="rating-pill">★ ${h.rating} (${h.reviewsCount} تقييم)</span></p>
      </div>
      <button class="close-btn" onclick="closeModal('detailModal')">✕</button>
    </div>

    <div class="detail-section" style="margin-top: 0; padding-top: 0; border-top: none;">
      <h4>🛏️ الأسرّة المتاحة والأسعار لكل قسم</h4>
      <table class="detail-table">
        <thead>
          <tr><th>القسم / الغرفة</th><th>الفاضي</th><th>سعر الليلة</th><th>التأمين</th></tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>

    <div class="detail-section">
      <h4>🧮 حاسبة التكلفة التقديرية قبل ما تروح</h4>
      <div class="estimator-box">
        <div class="filters-grid">
          <div class="filter-group">
            <label for="estDept">اختر القسم / الغرفة</label>
            <select id="estDept">${deptOptions}</select>
          </div>
          <div class="filter-group">
            <label for="estNights">عدد الليالي المتوقعة</label>
            <input type="number" id="estNights" min="1" max="60" value="3" />
          </div>
          <div class="filter-group">
            <label class="checkbox-row" style="padding-top: 24px;">
              <input type="checkbox" id="estCompanion" />
              <span>إضافة سرير مرافق (${formatMoney(h.companionBedPrice)}/ليلة)</span>
            </label>
          </div>
        </div>
        <div id="estResult" class="estimator-result"></div>
      </div>
    </div>

    <div class="detail-section">
      <h4>💰 التكاليف الإضافية وطرق الدفع</h4>
      <div class="info-grid">
        <div class="info-box"><span>رسوم فتح ملف / طوارئ</span><strong>${formatMoney(h.erFee)}</strong></div>
        <div class="info-box"><span>سعر سرير المرافق / ليلة</span><strong>${formatMoney(h.companionBedPrice)}</strong></div>
        <div class="info-box"><span>طرق الدفع المتاحة</span><strong>${(h.paymentMethods || []).join(" • ")}</strong></div>
      </div>
    </div>

    <div class="detail-section">
      <h4>🩺 التخصصات والتجهيزات الطبية</h4>
      <div class="info-grid" style="margin-bottom: 10px;">
        <div class="info-box"><span>أجهزة تنفس صناعي متاحة</span><strong>${h.ventilatorsAvailable} أجهزة</strong></div>
        <div class="info-box"><span>مواعيد الزيارة</span><strong>${h.visitingHours}</strong></div>
      </div>
      <div class="insurance-tags" style="margin-bottom: 8px;">
        ${(h.specialties || []).map((s) => `<span class="ins-tag">${s}</span>`).join("")}
      </div>
      <div class="insurance-tags">
        ${(h.amenities || []).map((a) => `<span class="ins-tag">✓ ${a}</span>`).join("")}
      </div>
    </div>

    <div class="detail-section">
      <h4>🛡️ شركات التأمين المتعاقدة</h4>
      <div class="insurance-tags">
        ${h.insurance.map((ins) => `<span class="ins-tag">${ins}</span>`).join("")}
      </div>
    </div>

    <div style="display: flex; gap: 10px; margin-top: 20px; flex-wrap: wrap;">
      <a href="tel:${h.phone}" class="btn btn-primary">📞 الخط الساخن (${h.phone})</a>
      <a href="tel:${h.emergencyPhone}" class="btn">🚑 طوارئ (${h.emergencyPhone})</a>
      <a href="https://wa.me/?text=${shareText}" target="_blank" rel="noopener noreferrer" class="btn btn-success">💬 مشاركة واتساب</a>
      <a href="${h.mapsUrl}" target="_blank" rel="noopener noreferrer" class="btn">🗺️ الخريطة</a>
      <button class="btn" onclick="closeModal('detailModal')">إغلاق</button>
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
        <div style="font-size: 0.85rem;">التكلفة التقديرية للإقامة (${nights} ليالي + الطوارئ):</div>
        <strong style="font-size: 1.25rem; color: var(--accent);">${formatMoney(stayTotal)}</strong>
      </div>
      <div>
        <div style="font-size: 0.85rem;">التأمين المطلوب عند الدخول (Deposit):</div>
        <strong style="font-size: 1.05rem;">${formatMoney(dept.deposit)}</strong>
      </div>
    `;
  }

  [estDept, estNights, estCompanion].forEach((el) => {
    el.addEventListener("input", updateEstimate);
    el.addEventListener("change", updateEstimate);
  });
  updateEstimate();

  elements.detailModal.classList.add("open");
};

window.closeModal = function (modalId) {
  document.getElementById(modalId).classList.remove("open");
};

// Hospital Admin Demo Modal
function populateAdminSelect() {
  elements.adminHospitalSelect.innerHTML = hospitals
    .map((h) => `<option value="${h.id}">${h.name}</option>`)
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
          <strong>${d.label}</strong>
          <div style="font-size: 0.8rem; color: var(--text-muted);">السعر: ${formatMoney(d.price)} / ليلة</div>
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
  const val = Number(elements.priceRange.value);
  elements.priceValue.textContent = val === 0 ? "مجاني فقط" : `${val.toLocaleString("en-US")} ج.م`;
  renderAll();
});

[
  elements.searchInput,
  elements.govFilter,
  elements.typeFilter,
  elements.specialtyFilter,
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
  elements.deptFilter.value = "icu";
  elements.priceRange.value = 12000;
  elements.priceValue.textContent = "12,000 ج.م";
  elements.availableOnly.checked = false;
  elements.sortBy.value = "updated";
  activePreset = null;
  document.querySelectorAll(".preset-chip").forEach((c) => c.classList.remove("active"));
  renderAll();
});

// Init
initTheme();
populateFilters();
renderAll();
