import type { AppLanguage } from '../types';

export interface TranslationStrings {
  appName: string;
  home: string;
  ramadan: string;
  quran: string;
  nearby: string;
  prayer: string;
  islamic: string;
  ical: string;
  weather: string;
  radar: string;
  clock: string;
  calculator: string;
  notes: string;
  settings: string;
  sehriEnds: string;
  iftariTime: string;
  dailyAyat: string;
  ramadanIn: string;
  day: string;
  days: string;
  ramadanDay: string;
  timetableHint: string;
  next: string;
  light: string;
  dark: string;
  theme: string;
  language: string;
  general: string;
  display: string;
  dataSync: string;
  location: string;
  applications: string;
  about: string;
  liveTraffic: string;
  nearbyStores: string;
  dealsPromos: string;
  useMyLocation: string;
  searchLocation: string;
  supermarket: string;
  shoppingMall: string;
  restaurant: string;
  bakery: string;
  pharmacy: string;
  cafe: string;
  searchOffers: string;
  openInMaps: string;
  setAsDeskCity: string;
  addDeal: string;
  storeName: string;
  offerDetails: string;
  discountLabel: string;
  validUntil: string;
  noDeals: string;
  back: string;
  today: string;
  online: string;
  offline: string;
  exportBackup: string;
  importBackup: string;
  resetDefaults: string;
  aboutFooter: string;
}

export const TRANSLATIONS: Record<AppLanguage, TranslationStrings> = {
  en: {
    appName: 'Arooj Aamir Home',
    home: 'Home',
    ramadan: 'Ramadan',
    quran: 'Quran Audio',
    nearby: 'Traffic & Deals',
    prayer: 'Prayer Times',
    islamic: 'Islamic Calendar',
    ical: 'iCal',
    weather: 'Weather',
    radar: 'Radar',
    clock: 'Clock',
    calculator: 'Calculator',
    notes: 'Notes',
    settings: 'Settings',
    sehriEnds: 'Sehri Ends',
    iftariTime: 'Iftari Time',
    dailyAyat: 'Daily Ayat',
    ramadanIn: 'Ramadan begins in',
    day: 'day',
    days: 'days',
    ramadanDay: 'Ramadan Day',
    timetableHint: 'Tap for full 30-day timetable',
    next: 'Next',
    light: 'Light',
    dark: 'Dark',
    theme: 'Theme',
    language: 'Language',
    general: 'General',
    display: 'Display',
    dataSync: 'Data & Sync',
    location: 'Location',
    applications: 'Applications',
    about: 'About',
    liveTraffic: 'Live Traffic',
    nearbyStores: 'Nearby Stores',
    dealsPromos: 'Deals & Promotions',
    useMyLocation: 'Use My Location',
    searchLocation: 'Search city or area…',
    supermarket: 'Supermarkets',
    shoppingMall: 'Malls',
    restaurant: 'Restaurants',
    bakery: 'Bakeries',
    pharmacy: 'Pharmacies',
    cafe: 'Cafes',
    searchOffers: 'Find Current Deals',
    openInMaps: 'Open in Maps',
    setAsDeskCity: 'Use for Prayer & Weather',
    addDeal: 'Save Deal',
    storeName: 'Store name',
    offerDetails: 'Promotion or deal details',
    discountLabel: 'Discount (optional)',
    validUntil: 'Valid until',
    noDeals: 'No saved promotions yet. Save deals you spot at nearby stores.',
    back: 'Back',
    today: 'Today',
    online: 'Online',
    offline: 'Offline',
    exportBackup: 'Export Backup',
    importBackup: 'Import Backup',
    resetDefaults: 'Reset Defaults',
    aboutFooter: 'Free for everyone. Made with love—please keep my parents in your prayers.',
  },
  ur: {
    appName: 'عروج عامر ہوم',
    home: 'ہوم',
    ramadan: 'رمضان',
    quran: 'قرآن آڈیو',
    nearby: 'ٹریفک اور ڈیلز',
    prayer: 'اوقاتِ نماز',
    islamic: 'اسلامی کیلنڈر',
    ical: 'کیلنڈر',
    weather: 'موسم',
    radar: 'ریڈار',
    clock: 'گھڑی',
    calculator: 'کیلکولیٹر',
    notes: 'نوٹس',
    settings: 'سیٹنگز',
    sehriEnds: 'اختتامِ سحری',
    iftariTime: 'وقتِ افطاری',
    dailyAyat: 'آج کی آیت',
    ramadanIn: 'رمضان شروع ہونے میں',
    day: 'دن',
    days: 'دن',
    ramadanDay: 'رمضان المبارک کا دن',
    timetableHint: 'مکمل 30 دن کے اوقات دیکھنے کے لیے ٹیپ کریں',
    next: 'اگلا',
    light: 'لائٹ',
    dark: 'ڈارک',
    theme: 'تھیم',
    language: 'زبان',
    general: 'عمومی',
    display: 'ڈسپلے',
    dataSync: 'ڈیٹا اور بیک اپ',
    location: 'مقام',
    applications: 'ایپس',
    about: 'تعارف',
    liveTraffic: 'براہِ راست ٹریفک',
    nearbyStores: 'قریبی اسٹورز',
    dealsPromos: 'آفرز اور پروموشنز',
    useMyLocation: 'میرا مقام استعمال کریں',
    searchLocation: 'شہر یا علاقہ تلاش کریں…',
    supermarket: 'سپر مارکیٹ',
    shoppingMall: 'شاپنگ مالز',
    restaurant: 'ریستوران',
    bakery: 'بیکریاں',
    pharmacy: 'فارمیسی',
    cafe: 'کیفے',
    searchOffers: 'موجودہ آفرز دیکھیں',
    openInMaps: 'میپس میں کھولیں',
    setAsDeskCity: 'نماز اور موسم کے لیے سیٹ کریں',
    addDeal: 'ڈیل محفوظ کریں',
    storeName: 'اسٹور کا نام',
    offerDetails: 'پروموشن یا ڈیل کی تفصیل',
    discountLabel: 'رعایت (اختیاری)',
    validUntil: 'آخری تاریخ',
    noDeals: 'ابھی کوئی ڈیل محفوظ نہیں ہے۔ قریبی اسٹورز کی آفرز یہاں محفوظ کریں۔',
    back: 'واپس',
    today: 'آج',
    online: 'آن لائن',
    offline: 'آف لائن',
    exportBackup: 'بیک اپ ڈاؤن لوڈ کریں',
    importBackup: 'بیک اپ بحال کریں',
    resetDefaults: 'ڈیفالٹ ری سیٹ کریں',
    aboutFooter: 'سب کے لیے مفت۔ محبت سے بنایا گیا—براہِ کرم میرے والدین کو اپنی دعاؤں میں یاد رکھیں۔',
  },
  ar: {
    appName: 'بيت عروج عامر',
    home: 'الرئيسية',
    ramadan: 'رمضان',
    quran: 'القرآن صوتي',
    nearby: 'المرور والعروض',
    prayer: 'مواقيت الصلاة',
    islamic: 'التقويم الهجري',
    ical: 'التقويم',
    weather: 'الطقس',
    radar: 'الرادار',
    clock: 'الساعة',
    calculator: 'الحاسبة',
    notes: 'الملاحظات',
    settings: 'الإعدادات',
    sehriEnds: 'نهاية السحور',
    iftariTime: 'وقت الإفطار',
    dailyAyat: 'آية اليوم',
    ramadanIn: 'يبدأ رمضان خلال',
    day: 'يوم',
    days: 'أيام',
    ramadanDay: 'اليوم من رمضان',
    timetableHint: 'اضغط لعرض جدول 30 يوماً كاملاً',
    next: 'التالي',
    light: 'فاتح',
    dark: 'داكن',
    theme: 'المظهر',
    language: 'اللغة',
    general: 'عام',
    display: 'العرض',
    dataSync: 'البيانات والنسخ',
    location: 'الموقع',
    applications: 'التطبيقات',
    about: 'حول',
    liveTraffic: 'حركة المرور المباشرة',
    nearbyStores: 'المتاجر القريبة',
    dealsPromos: 'العروض والتخفيضات',
    useMyLocation: 'استخدام موقعي الحالي',
    searchLocation: 'ابحث عن مدينة أو منطقة…',
    supermarket: 'سوبرماركت',
    shoppingMall: 'مجمعات تجارية',
    restaurant: 'مطاعم',
    bakery: 'مخابز',
    pharmacy: 'صيدليات',
    cafe: 'مقاهي',
    searchOffers: 'البحث عن العروض الحالية',
    openInMaps: 'فتح في الخرائط',
    setAsDeskCity: 'اعتماد للصلاة والطقس',
    addDeal: 'حفظ العرض',
    storeName: 'اسم المتجر',
    offerDetails: 'تفاصيل العرض أو الخصم',
    discountLabel: 'الخصم (اختياري)',
    validUntil: 'صالح حتى',
    noDeals: 'لا توجد عروض محفوظة بعد. احفظ العروض التي تجدها في المتاجر القريبة.',
    back: 'رجوع',
    today: 'اليوم',
    online: 'متصل',
    offline: 'غير متصل',
    exportBackup: 'تصدير نسخة احتياطية',
    importBackup: 'استيراد نسخة احتياطية',
    resetDefaults: 'إعادة الضبط',
    aboutFooter: 'مجاني للجميع. صُنع بحب — أرجو أن تذكروا والديّ في دعائكم.',
  },
};

export function isRTL(lang: AppLanguage): boolean {
  return lang === 'ur' || lang === 'ar';
}
