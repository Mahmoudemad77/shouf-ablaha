# Shouf Ablaha (شوف قبلها) — Project Documentation

## 1. Overview & Vision
**Shouf Ablaha (شوف قبلها)** is a mobile-first web platform designed to bring **real-time bed availability** and **transparent pricing** to healthcare in Egypt. It allows patients and their families—especially during emergencies—to search for any hospital in Egypt and immediately see:
- How many beds are currently available in each department (ICU, Intermediate Care, Regular Rooms, NICU/Incubators).
- The exact nightly cost per room category and any required admission deposit.
- Supported medical insurance providers, location, and direct emergency contact.

The core mission is simple: **no family should waste critical emergency minutes driving from hospital to hospital looking for an empty ICU bed, or face unexpected financial shock at the reception desk.**

---

## 2. The Problem
In Egypt, finding a hospital bed during an emergency often involves two major crises happening at the exact same time:
1. **The Availability Blind Spot:** Families call or physically visit multiple hospitals in panic, only to hear *"We have no empty ICU beds"* at the gate.
2. **The Price Shock:** Even when a bed is found, families often do not know the nightly rate or the required upfront deposit (which can range from a few thousand to tens of thousands of EGP) until they arrive—forcing painful, high-stress transfers when they cannot afford it.

---

## 3. The Solution (Web-First / PWA)
A fast, lightweight **Web Application (Mobile-First)** accessible instantly from any browser or search engine without requiring an app download:
- **Public Search Portal:** Instant search by hospital name, governorate/district, specialty, or maximum nightly budget.
- **Hospital Admin Dashboard:** A simple portal for hospital reception/admissions staff to update available bed counts and pricing in seconds.
- **Trust & Freshness Indicators:** Every hospital card displays a `"Last updated X minutes ago"` badge and verified contact numbers.

---

## 4. Concrete Usage Examples

### Example 1: Emergency ICU Search in Cairo
**Scenario:** Kareem needs an Intensive Care Unit (ICU) bed for his father in Nasr City, Cairo, with a maximum budget of 8,000 EGP/night.
1. Kareem opens the website on his phone (no login required).
2. He types **"مدينة نصر"** (Nasr City) or filters by:
   - Governorate: `Cairo`
   - Department: `ICU (عناية مركزة)`
   - Max Price: `8,000 EGP / night`
   - Availability: `At least 1 bed available`
3. **Result:** The platform displays matching hospitals ranked by distance and availability:
   - **Dar Al Fouad Hospital (Nasr City)** — `2 ICU beds available` | `7,500 EGP/night` | Deposit: `15,000 EGP` | Updated: `12 mins ago`
   - **Al-Amal Specialized Hospital** — `4 ICU beds available` | `5,200 EGP/night` | Deposit: `10,000 EGP` | Updated: `25 mins ago`
4. Kareem taps **"Call Reception"** to confirm and reserve before heading out.

### Example 2: Looking Up a Specific Hospital by Name
**Scenario:** Sara was told to take her mother to **"مستشفى السلام الدولي" (As-Salam International Hospital)**, and she wants to check room prices and availability beforehand.
1. She types `"السلام الدولي"` in the main search bar.
2. The hospital profile opens with a clear breakdown:
   - **ICU (عناية مركزة):** `3 empty beds` — `9,500 EGP / night`
   - **Intermediate Care (عناية متوسطة):** `5 empty beds` — `6,000 EGP / night`
   - **Single Private Room (غرفة فردية):** `8 empty rooms` — `3,800 EGP / night`
   - **Shared Room (غرفة مزدوجة):** `12 empty beds` — `2,200 EGP / night`
   - **Insurance Accepted:** AXA, MetLife, Bupa, NextCare.

### Example 3: Hospital Staff Updating Bed Availability
**Scenario:** A patient is discharged from the ICU at Al-Amal Hospital.
1. The reception supervisor opens the **Hospital Portal** on their desk PC.
2. They click the `+` button next to **ICU Available Beds** (changing `3` → `4`) and hit **Save**.
3. The public website updates immediately, and the timestamp resets to `"Updated just now"`.

---

## 5. Sample Data Model (JSON)

```json
{
  "id": "hosp_cairo_001",
  "name_ar": "مستشفى السلام الدولي - المعادي",
  "name_en": "As-Salam International Hospital - Maadi",
  "type": "Private",
  "governorate": "Cairo",
  "district": "Maadi",
  "phone": "+20225240250",
  "emergency_hotline": "19885",
  "last_updated": "2026-12-23T22:15:00+02:00",
  "departments": {
    "icu": {
      "label_ar": "العناية المركزة",
      "available_beds": 3,
      "total_beds": 24,
      "price_per_night_egp": 9500,
      "deposit_egp": 20000
    },
    "intermediate_care": {
      "label_ar": "العناية المتوسطة",
      "available_beds": 5,
      "total_beds": 18,
      "price_per_night_egp": 6000,
      "deposit_egp": 12000
    },
    "private_room": {
      "label_ar": "غرفة عادية فردية",
      "available_beds": 8,
      "total_beds": 60,
      "price_per_night_egp": 3800,
      "deposit_egp": 7000
    },
    "nicu": {
      "label_ar": "حضّانات الأطفال",
      "available_beds": 2,
      "total_beds": 12,
      "price_per_night_egp": 4500,
      "deposit_egp": 10000
    }
  },
  "insurance_partners": ["AXA", "MetLife", "Bupa", "Allianz"]
}
```

---

## 6. Recommended Web Architecture (MVP)
- **Frontend:** Next.js / React + Tailwind CSS (RTL Arabic & LTR English support, Mobile-First PWA).
- **Backend / Database:** Supabase or Firebase (provides real-time updates when hospitals change bed counts, plus built-in auth for hospital admins).
- **Maps & Location:** Google Maps / Leaflet for nearest-hospital sorting.
- **Deployment:** Vercel or Cloudflare Pages for fast loading across 3G/4G mobile networks in Egypt.
