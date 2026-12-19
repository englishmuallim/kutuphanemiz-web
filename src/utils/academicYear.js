// Akademik yıl (eğitim-öğretim yılı) için SAF yardımcılar. DB'ye erişmez.
// Kural (Deneliz ile birebir aynı): yıl 1 Temmuz – 30 Haziran, Europe/Istanbul takvim günüyle
// hesaplanır; sunucunun saat diliminden bağımsızdır.

const ISTANBUL_TZ = 'Europe/Istanbul';

const istanbulPartsFormatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: ISTANBUL_TZ,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric'
});

// Şimdiki zaman. KUTUPHANEMIZ_FAKE_NOW yalnızca development/test ortamında dikkate alınır;
// production'da (veya NODE_ENV tanımsızken) HİÇ okunmaz.
const getNow = () => {
    const env = process.env.NODE_ENV;
    if (env === 'development' || env === 'test') {
        const fake = process.env.KUTUPHANEMIZ_FAKE_NOW;
        if (fake) {
            const d = new Date(fake);
            if (!Number.isNaN(d.getTime())) return d;
        }
    }
    return new Date();
};

// Verilen anın Europe/Istanbul takvim günü: { year, month (1-12), day }.
const getIstanbulDateParts = (now = getNow()) => {
    const parts = {};
    for (const p of istanbulPartsFormatter.formatToParts(now)) {
        if (p.type === 'year' || p.type === 'month' || p.type === 'day') parts[p.type] = Number(p.value);
    }
    return parts;
};

// Ay >= 7 ise "Y-(Y+1)", değilse "(Y-1)-Y".
const getCurrentAcademicYear = (now = getNow()) => {
    const { year, month } = getIstanbulDateParts(now);
    const startYear = month >= 7 ? year : year - 1;
    return `${startYear}-${startYear + 1}`;
};

// Toplu sınıf atlatmada "kapanan yıl": İstanbul takvim yılı - 1 başlangıçlı yıl, aydan bağımsız.
// 1 Ocak'ta değişir.
const getClosingAcademicYear = (now = getNow()) => {
    const { year } = getIstanbulDateParts(now);
    return `${year - 1}-${year}`;
};

// "2025-2026" -> "2026". Format uymuyorsa/boşsa null.
const getAcademicYearEndYear = (academicYear) => {
    const parts = String(academicYear ?? '').split('-');
    if (parts.length !== 2 || !/^\d{4}$/.test(parts[0]) || !/^\d{4}$/.test(parts[1])) return null;
    return parts[1];
};

// "2025-2026" -> { startDate: '2025-07-01', endDate: '2026-06-30' }. Geçersiz girdide null.
const getAcademicYearRange = (academicYear) => {
    const parts = String(academicYear ?? '').split('-');
    if (parts.length !== 2 || !/^\d{4}$/.test(parts[0]) || !/^\d{4}$/.test(parts[1])) return null;
    const startYear = Number(parts[0]);
    const endYear = Number(parts[1]);
    if (endYear !== startYear + 1) return null;
    return { startDate: `${startYear}-07-01`, endDate: `${endYear}-06-30` };
};

module.exports = {
    getNow,
    getIstanbulDateParts,
    getCurrentAcademicYear,
    getClosingAcademicYear,
    getAcademicYearEndYear,
    getAcademicYearRange
};
