import booleanPointInPolygon from "@turf/boolean-point-in-polygon";
import { point } from "@turf/helpers";
import type { Feature, FeatureCollection, MultiPolygon, Polygon } from "geojson";
import saudiRegionsRaw from "@/data/saudiRegions.json";
import { GeographicSector } from "@/utils/saudiSectorsGIS";

export interface CityHierarchyItem {
  nameAr: string;
  nameEn: string;
  districts: string[];
}

export interface AdministrativeRegion {
  id: string;
  shapeISO: string;
  nameAr: string;
  nameEn: string;
  sector: GeographicSector;
  cities: CityHierarchyItem[];
}

/**
 * التقسيم الإداري والجغرافي الثلاثي الرسمي للمملكة العربية السعودية:
 * 1. المنطقة الإدارية (13 منطقة)
 * 2. المدينة / المحافظة المركزية
 * 3. الأحياء والمراكز التابعة
 */
export const SAUDI_ADMINISTRATIVE_REGIONS: AdministrativeRegion[] = [
  {
    id: "riyadh",
    shapeISO: "SA-01",
    nameAr: "منطقة الرياض",
    nameEn: "Riyadh Region",
    sector: "Central",
    cities: [
      {
        nameAr: "الرياض",
        nameEn: "Riyadh",
        districts: [
          "العليا", "النزهة", "الياسمين", "الملز", "الروضة", "الشفا",
          "الدار البيضاء", "طريق الحائر", "العزيزية", "السلي", "لبن",
          "عرقة", "النرجس", "العارض", "الرمال", "الجنادرية", "ديراب",
        ],
      },
      { nameAr: "الخرج", nameEn: "Al Kharj", districts: ["السيح", "الهياثم", "الدلم", "اليمامة", "السلمية"] },
      { nameAr: "الدوادمي", nameEn: "Al Duwadimi", districts: ["الجمش", "ساجر", "البجادية", "مصدة"] },
      { nameAr: "المجمعة", nameEn: "Al Majma'ah", districts: ["حوطة سدير", "تمير", "الأرطاوية", "روضة سدير"] },
      { nameAr: "القويعية", nameEn: "Al Quway'iyah", districts: ["الرويضة", "حلبان", "الرين"] },
      { nameAr: "وادي الدواسر", nameEn: "Wadi Al-Dawasir", districts: ["الخماسين", "اللدام", "النويعمة", "السليل"] },
      { nameAr: "الأفلاج", nameEn: "Al Aflaj", districts: ["ليلى", "البديع", "الهدار"] },
      { nameAr: "الزلفي", nameEn: "Al Zulfi", districts: ["اليمامة", "الصديق", "الخليج"] },
      { nameAr: "شقراء", nameEn: "Shaqra", districts: ["أشيقر", "القصب", "ثرمداء"] },
      { nameAr: "حوطة بني تميم", nameEn: "Hotat Bani Tamim", districts: ["الحلوة", "نعام", "الحريق"] },
      { nameAr: "عفيف", nameEn: "Afif", districts: ["الصقرة", "الأشعرية"] },
      { nameAr: "رماح", nameEn: "Rumah", districts: ["الرمحية", "شوية", "المزيرع"] },
      { nameAr: "المزاحمية", nameEn: "Al Muzahimiyah", districts: ["ضرما", "الغطغط", "تبراك"] },
    ],
  },
  {
    id: "makkah",
    shapeISO: "SA-02",
    nameAr: "منطقة مكة المكرمة",
    nameEn: "Makkah Region",
    sector: "West",
    cities: [
      {
        nameAr: "مكة المكرمة",
        nameEn: "Makkah",
        districts: ["العزيزية", "الشرائع", "المعيصم", "النسيم", "العوالي", "الكعكية", "الزاهر", "النوارية"],
      },
      {
        nameAr: "جدة",
        nameEn: "Jeddah",
        districts: ["الحمراء", "الروضة", "الصفا", "المرجان", "الحمدانية", "أبحر", "الفيصلية", "النعيم", "الخمرة"],
      },
      {
        nameAr: "الطائف",
        nameEn: "Taif",
        districts: ["الحوية", "الشفا", "الهدا", "السيل الكبير", "شهار", "الفيصلية", "عشيرة"],
      },
      { nameAr: "رابغ", nameEn: "Rabigh", districts: ["المرجانية", "ثول", "مستورة"] },
      { nameAr: "القنفذة", nameEn: "Al Qunfudhah", districts: ["القوز", "المظيلف", "حلي"] },
      { nameAr: "الليث", nameEn: "Al Lith", districts: ["الوسقة", "غمدان", "أضم"] },
      { nameAr: "الخرمة", nameEn: "Al Khurmah", districts: ["الغريف", "الدغيمية"] },
      { nameAr: "تربة", nameEn: "Turbah", districts: ["العلاوة", "شعر"] },
      { nameAr: "الجموم", nameEn: "Al Jumum", districts: ["عسفان", "هدى الشام"] },
    ],
  },
  {
    id: "madinah",
    shapeISO: "SA-03",
    nameAr: "منطقة المدينة المنورة",
    nameEn: "Madinah Region",
    sector: "West",
    cities: [
      {
        nameAr: "المدينة المنورة",
        nameEn: "Madinah",
        districts: ["قباء", "العزيزية", "العوالي", "سلطانة", "الدعيثة", "شوران", "أحد", "الجابرية"],
      },
      { nameAr: "ينبع", nameEn: "Yanbu", districts: ["ينبع الصناعية", "ينبع البحر", "ينبع النخل", "الشرم"] },
      { nameAr: "العلا", nameEn: "AlUla", districts: ["الصخيرات", "الحجر", "مغيراء"] },
      { nameAr: "بدر", nameEn: "Badr", districts: ["الرايس", "المسيجيد", "الواسطة"] },
      { nameAr: "المهد", nameEn: "Mahd Adh Dhahab", districts: ["السويرقية", "ثرب"] },
      { nameAr: "خيبر", nameEn: "Khaybar", districts: ["العشاش", "الثمد"] },
      { nameAr: "الحناكية", nameEn: "Al Hinakiyah", districts: ["النخيل", "الصويدرة"] },
    ],
  },
  {
    id: "qassim",
    shapeISO: "SA-05",
    nameAr: "منطقة القصيم",
    nameEn: "Al-Qassim Region",
    sector: "Central",
    cities: [
      { nameAr: "بريدة", nameEn: "Buraidah", districts: ["الصفراء", "الفايزية", "الإسكان", "الريان", "النهضة", "الأفق"] },
      { nameAr: "عنيزة", nameEn: "Unaizah", districts: ["الفاخرية", "الأشرفية", "المنار", "الخليج"] },
      { nameAr: "الرس", nameEn: "Ar Rass", districts: ["الشنانه", "القدس", "المشرفة"] },
      { nameAr: "المذنب", nameEn: "Al Mithnab", districts: ["الخرماء", "الروضة"] },
      { nameAr: "البكيرية", nameEn: "Al Bukayriyah", districts: ["الشيحية", "الهلالية"] },
      { nameAr: "البدائع", nameEn: "Al Badayea", districts: ["الوسطى", "الربيع"] },
      { nameAr: "عقلة الصقور", nameEn: "Uqlat As Suqur", districts: ["الطرفية", "البتراء"] },
    ],
  },
  {
    id: "eastern",
    shapeISO: "SA-04",
    nameAr: "المنطقة الشرقية",
    nameEn: "Eastern Region",
    sector: "East",
    cities: [
      { nameAr: "الدمام", nameEn: "Dammam", districts: ["الشاطئ", "الفيصلية", "الروضة", "البديعة", "طيبة", "الندى", "الجلوية"] },
      { nameAr: "الخبر", nameEn: "Khobar", districts: ["العقربية", "العزيزية", "الراكة", "الحزام الذهبي", "الثقبة"] },
      { nameAr: "الظهران", nameEn: "Dhahran", districts: ["الدوحة", "الدانة", "الجامعة", "أرامكو"] },
      { nameAr: "الأحساء", nameEn: "Al Ahsa", districts: ["الهفوف", "المبرز", "العيون", "الجفر", "سلوى", "العمران"] },
      { nameAr: "الجبيل", nameEn: "Jubail", districts: ["الجبيل الصناعية", "الجبيل البلد", "الفناتير", "الدفي"] },
      { nameAr: "حفر الباطن", nameEn: "Hafar Al-Batin", districts: ["العزيزية", "الفيصلية", "القيصومة", "الذيبية"] },
      { nameAr: "القطيف", nameEn: "Qatif", districts: ["سيهات", "تاروت", "صفوى", "عنك"] },
      { nameAr: "الخفجي", nameEn: "Khafji", districts: ["السفانية", "أبرق الكبريت"] },
      { nameAr: "بقيق", nameEn: "Buqayq", districts: ["عين دار", "صلاصل"] },
      { nameAr: "النعيرية", nameEn: "An Nuayriyah", districts: ["الصرار", "مليجة"] },
    ],
  },
  {
    id: "asir",
    shapeISO: "SA-14",
    nameAr: "منطقة عسير",
    nameEn: "Asir Region",
    sector: "South",
    cities: [
      {
        nameAr: "أبها",
        nameEn: "Abha",
        districts: ["المنسك", "المحالة", "السودة", "العرين", "شمسان", "البديع", "النميص", "الموظفين", "الضباب"],
      },
      {
        nameAr: "خميس مشيط",
        nameEn: "Khamis Mushait",
        districts: ["الوسام", "حسام", "الراقي", "الرصراص", "أم سرار", "تندحة", "طريق الرياض"],
      },
      { nameAr: "محايل عسير", nameEn: "Muhayil", districts: ["الضرس", "الحيلة", "بارق", "قنا"] },
      { nameAr: "بيشة", nameEn: "Bisha", districts: ["الحازمي", "النقيع", "تبالة", "الجنينة"] },
      { nameAr: "النماص", nameEn: "Al Namas", districts: ["تنومة", "بني عمرو", "حلباء"] },
      { nameAr: "أحد رفيدة", nameEn: "Ahad Rafidah", districts: ["الواديين", "الفرعين", "آل الداحس"] },
      { nameAr: "ظهران الجنوب", nameEn: "Dhahran Al Janoub", districts: ["الحرجة", "الفيض", "علب"] },
      { nameAr: "سراة عبيدة", nameEn: "Sarat Abidah", districts: ["العرقين", "وادي الحيا"] },
      { nameAr: "رجال ألمع", nameEn: "Rijal Almaa", districts: ["الشعبين", "حسوة", "الحبيل"] },
      { nameAr: "بلقرن", nameEn: "Balqarn", districts: ["سبت العلايا", "الشعف"] },
      { nameAr: "تثليث", nameEn: "Tathleeth", districts: ["الزرق", "الصبيخة"] },
      { nameAr: "المجاردة", nameEn: "Al Majardah", districts: ["خاط", "ثربان"] },
    ],
  },
  {
    id: "tabuk",
    shapeISO: "SA-07",
    nameAr: "منطقة تبوك",
    nameEn: "Tabuk Region",
    sector: "North",
    cities: [
      { nameAr: "تبوك", nameEn: "Tabuk", districts: ["المروج", "العليا", "الورود", "السليمانية", "الفيصلية", "القادسية"] },
      { nameAr: "ضباء", nameEn: "Duba", districts: ["المويلح", "الخريبة", "شرما"] },
      { nameAr: "الوجه", nameEn: "Al Wajh", districts: ["المنشية", "الكر", "الزريب"] },
      { nameAr: "أملج", nameEn: "Umluj", districts: ["الحرة", "الشبعان", "النصبة"] },
      { nameAr: "تيماء", nameEn: "Tayma", districts: ["الربوة", "الجهراء", "الكتيب"] },
      { nameAr: "حقل", nameEn: "Haql", districts: ["الدرة", "الظهر", "علقان"] },
      { nameAr: "نيوم", nameEn: "NEOM", districts: ["شرما", "قيال", "مقنا"] },
    ],
  },
  {
    id: "hail",
    shapeISO: "SA-06",
    nameAr: "منطقة حائل",
    nameEn: "Hail Region",
    sector: "North",
    cities: [
      { nameAr: "حائل", nameEn: "Hail", districts: ["النقرة", "الجامعيين", "صديان", "الوسيطاء", "الزهراء", "شراف"] },
      { nameAr: "بقعاء", nameEn: "Baqaa", districts: ["الشيحية", "تربة حائل"] },
      { nameAr: "الغزالة", nameEn: "Al Ghazalah", districts: ["الروضة", "المستجدة"] },
      { nameAr: "الشنان", nameEn: "Ash Shinan", districts: ["فيد", "الكهفة"] },
    ],
  },
  {
    id: "northern-borders",
    shapeISO: "SA-08",
    nameAr: "منطقة الحدود الشمالية",
    nameEn: "Northern Borders Region",
    sector: "North",
    cities: [
      { nameAr: "عرعر", nameEn: "Arar", districts: ["المساعدية", "الفيصلية", "الصالحية", "بدنة"] },
      { nameAr: "رفحاء", nameEn: "Rafha", districts: ["الجميماء", "العزيزية", "لينة"] },
      { nameAr: "طريف", nameEn: "Turaif", districts: ["العروبة", "اليرموك", "الوعد الشمال"] },
      { nameAr: "العويقيلة", nameEn: "Al Uwayqilah", districts: ["زهوة", "المركوز"] },
    ],
  },
  {
    id: "jazan",
    shapeISO: "SA-09",
    nameAr: "منطقة جازان",
    nameEn: "Jazan Region",
    sector: "South",
    cities: [
      { nameAr: "جازان", nameEn: "Jazan", districts: ["الشاطئ", "السويس", "المطار", "الروضة", "المدينة الصناعية"] },
      { nameAr: "صبيا", nameEn: "Sabya", districts: ["الظبية", "العالية", "قوز الجعافرة"] },
      { nameAr: "أبو عريش", nameEn: "Abu Arish", districts: ["السلام", "الأندلس", "العارضة"] },
      { nameAr: "صامطة", nameEn: "Samtah", districts: ["الطوال", "الموسم", "أحد المسارحة"] },
      { nameAr: "الدرب", nameEn: "Ad Darb", districts: ["الشقيق", "عتود", "ريم"] },
      { nameAr: "بيش", nameEn: "Baysh", districts: ["الفطيحة", "المطري"] },
    ],
  },
  {
    id: "najran",
    shapeISO: "SA-10",
    nameAr: "منطقة نجران",
    nameEn: "Najran Region",
    sector: "South",
    cities: [
      {
        nameAr: "نجران",
        nameEn: "Najran",
        districts: ["الفيصلية", "الفهد", "الغويلا", "العريسة", "أبا السعود", "المراطة", "الشرفة", "دحضة"],
      },
      { nameAr: "شرورة", nameEn: "Sharurah", districts: ["السلطانية", "العزيزية", "الوديعة"] },
      { nameAr: "حبونا", nameEn: "Hubuna", districts: ["الحرشف", "المجمع"] },
      { nameAr: "بدر الجنوب", nameEn: "Badr Al Janoub", districts: ["الخانق", "لدمة"] },
      { nameAr: "يدمة", nameEn: "Yadamah", districts: ["الوجيد", "العرف"] },
      { nameAr: "ثار", nameEn: "Thar", districts: ["تلاع", "قطن"] },
      { nameAr: "خباش", nameEn: "Khubash", districts: ["الحصينية", "أبو رمل"] },
    ],
  },
  {
    id: "albaha",
    shapeISO: "SA-11",
    nameAr: "منطقة الباحة",
    nameEn: "Al Bahah Region",
    sector: "South",
    cities: [
      { nameAr: "الباحة", nameEn: "Al Bahah", districts: ["الزرقاء", "بني سار", "الظفير", "رغدان"] },
      { nameAr: "بلجرشي", nameEn: "Baljurashi", districts: ["الشرقية", "بالشهم", "بني كبير"] },
      { nameAr: "المخواة", nameEn: "Al Makhwah", districts: ["ناوان", "نمرة"] },
      { nameAr: "المندق", nameEn: "Al Mandaq", districts: ["دوس", "برحرح"] },
    ],
  },
  {
    id: "aljouf",
    shapeISO: "SA-12",
    nameAr: "منطقة الجوف",
    nameEn: "Al Jouf Region",
    sector: "North",
    cities: [
      { nameAr: "سكاكا", nameEn: "Sakaka", districts: ["المعاقلة", "الربوة", "اللقائط", "قارا", "زلوم"] },
      { nameAr: "دومة الجندل", nameEn: "Dumat Al-Jandal", districts: ["الأضارع", "الرديفة", "أبو عجرم"] },
      { nameAr: "القريات", nameEn: "Al Qurayyat", districts: ["الحديثة", "العيساوية", "كاف"] },
      { nameAr: "طبرجل", nameEn: "Tabarjal", districts: ["النبك أبو قصر", "ميقوع"] },
    ],
  },
];

const ISO_TO_ADMIN_REGION = new Map<string, AdministrativeRegion>(
  SAUDI_ADMINISTRATIVE_REGIONS.map((r) => [r.shapeISO, r])
);

const CUSTOM_DISTRICTS_STORAGE_KEY = "noor_custom_city_districts_v1";

function normalizeAr(str: string): string {
  return str
    .trim()
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .toLowerCase();
}

export function getCustomDistrictsMap(): Record<string, string[]> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(CUSTOM_DISTRICTS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function saveCustomCityDistricts(cityNameAr: string, districts: string[]): void {
  if (typeof window === "undefined" || !cityNameAr.trim()) return;
  try {
    const map = getCustomDistrictsMap();
    const key = normalizeAr(cityNameAr);
    map[key] = Array.from(new Set(districts.map((d) => d.trim()).filter(Boolean)));
    localStorage.setItem(CUSTOM_DISTRICTS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

/**
 * التعرف التلقائي الدقيق على المنطقة الإدارية من الإحداثيات باستخدام حدود geoBoundaries الرسمية
 */
export function detectAdminRegionByCoords(lat: number, lng: number): string | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const pt = point([lng, lat]);
  const rawFc = saudiRegionsRaw as unknown as FeatureCollection<Polygon | MultiPolygon>;

  for (const feat of rawFc.features) {
    const props = (feat.properties || {}) as { shapeISO?: string };
    const iso = props.shapeISO?.trim();
    if (!iso || !feat.geometry) continue;
    const region = ISO_TO_ADMIN_REGION.get(iso);
    if (region && booleanPointInPolygon(pt, feat as Feature<Polygon | MultiPolygon>)) {
      return region.nameAr;
    }
  }
  return null;
}

/**
 * استنتاج المنطقة الإدارية من اسم المدينة/المحافظة أو الإحداثيات
 */
export function inferAdminRegion(
  cityOrRegionName?: string | null,
  lat?: number | null,
  lng?: number | null
): string | null {
  const normalized = (cityOrRegionName || "").trim();

  if (normalized) {
    // 1. مطابقة مباشرة مع اسم المنطقة الإدارية (مع أو بدون كلمة "منطقة")
    const directRegion = SAUDI_ADMINISTRATIVE_REGIONS.find(
      (r) =>
        r.nameAr === normalized ||
        r.nameAr.replace(/^منطقة\s+/, "") === normalized.replace(/^منطقة\s+/, "") ||
        r.nameEn.toLowerCase() === normalized.toLowerCase()
    );
    if (directRegion) return directRegion.nameAr;

    // 2. مطابقة مع اسم مدينة أو محافظة مركزية تابعة
    const normInput = normalizeAr(normalized);
    for (const reg of SAUDI_ADMINISTRATIVE_REGIONS) {
      const matchedCity = reg.cities.find(
        (c) =>
          normalizeAr(c.nameAr) === normInput ||
          normInput.includes(normalizeAr(c.nameAr)) ||
          c.nameEn.toLowerCase() === normalized.toLowerCase()
      );
      if (matchedCity) return reg.nameAr;
    }
  }

  // 3. الاعتماد على الإحداثيات الجغرافية كمرجع حاسم
  if (typeof lat === "number" && typeof lng === "number" && lat !== 0 && lng !== 0) {
    return detectAdminRegionByCoords(lat, lng);
  }

  return null;
}

/**
 * جلب المدن / المحافظات المركزية التابعة لمنطقة إدارية محددة
 */
export function getCitiesForAdminRegion(adminRegionAr?: string | null): CityHierarchyItem[] {
  if (!adminRegionAr) {
    return SAUDI_ADMINISTRATIVE_REGIONS.flatMap((r) => r.cities);
  }
  const found = SAUDI_ADMINISTRATIVE_REGIONS.find(
    (r) =>
      r.nameAr === adminRegionAr ||
      r.nameAr.replace(/^منطقة\s+/, "") === adminRegionAr.replace(/^منطقة\s+/, "")
  );
  return found ? found.cities : [];
}

/**
 * جلب الأحياء / المناطق التابعة لمدينة محددة (الافتراضية + المضافة من لوحة الإدارة)
 */
export function getDistrictsForCity(cityNameAr?: string | null): string[] {
  if (!cityNameAr) return [];
  const normalized = cityNameAr.trim();
  const normInput = normalizeAr(normalized);

  let builtIn: string[] = [];
  for (const reg of SAUDI_ADMINISTRATIVE_REGIONS) {
    const city = reg.cities.find(
      (c) =>
        normalizeAr(c.nameAr) === normInput ||
        c.nameEn.toLowerCase() === normalized.toLowerCase()
    );
    if (city) {
      builtIn = city.districts;
      break;
    }
  }

  const customMap = getCustomDistrictsMap();
  const custom = customMap[normInput] || [];
  return Array.from(new Set([...builtIn, ...custom]));
}
