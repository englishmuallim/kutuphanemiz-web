// DB gerektirmez. Çalıştırma: node test-academic-year.js
// (TZ=UTC, TZ=Europe/Istanbul, TZ=America/Los_Angeles ile de aynı sonucu vermeli.)
const assert = require('assert');
const { execFileSync } = require('child_process');
const path = require('path');

const mod = path.join(__dirname, 'src/utils/academicYear.js');
const {
  getCurrentAcademicYear, getClosingAcademicYear, getAcademicYearEndYear, getAcademicYearRange, getNow
} = require(mod);
const studentUtils = require('./src/utils/studentUtils');

// [anlık (ISO), şimdiki, kapanan] — Europe/Istanbul takvim günü
const cases = [
  ['2026-06-30T12:00:00Z', '2025-2026', '2025-2026'],
  ['2026-07-01T12:00:00Z', '2026-2027', '2025-2026'],
  ['2026-12-19T12:00:00Z', '2026-2027', '2025-2026'],
  ['2026-12-31T21:30:00Z', '2026-2027', '2026-2027'], // İstanbul'da 2027-01-01 00:30
  ['2027-06-30T12:00:00Z', '2026-2027', '2026-2027'],
  ['2027-07-01T12:00:00Z', '2027-2028', '2026-2027'],
  ['2026-06-30T21:30:00Z', '2026-2027', '2025-2026'], // İstanbul'da 2026-07-01 00:30
  ['2026-06-30T20:59:59Z', '2025-2026', '2025-2026'], // İstanbul'da 2026-06-30 23:59:59
];
for (const [iso, cur, clo] of cases) {
  assert.strictEqual(getCurrentAcademicYear(new Date(iso)), cur, `şimdiki ${iso}`);
  assert.strictEqual(getClosingAcademicYear(new Date(iso)), clo, `kapanan ${iso}`);
}

assert.strictEqual(getAcademicYearEndYear('2025-2026'), '2026');
for (const bad of [null, undefined, '', '2025', '25-26', '2025-26', 'abcd-efgh', '2025-2026-2027']) {
  assert.strictEqual(getAcademicYearEndYear(bad), null, `geçersiz: ${bad}`);
}
// studentUtils aynı fonksiyon (tek kaynak) ve mezun eki aynen çalışıyor
assert.strictEqual(studentUtils.getAcademicYearEndYear, getAcademicYearEndYear);
assert.strictEqual(studentUtils.buildGraduatedStudentNo('130', '2025-2026'), '1302026');
assert.strictEqual(studentUtils.buildGraduatedStudentNo('130', 'x'), null);

assert.deepStrictEqual(getAcademicYearRange('2025-2026'), { startDate: '2025-07-01', endDate: '2026-06-30' });
assert.strictEqual(getAcademicYearRange('2025-2027'), null);
assert.strictEqual(getAcademicYearRange('bozuk'), null);

// getNow: FAKE_NOW yalnızca development/test'te dikkate alınır
const FAKE = '2020-03-05T10:00:00Z';
const probe = (nodeEnv) => {
  const env = { ...process.env, KUTUPHANEMIZ_FAKE_NOW: FAKE };
  if (nodeEnv === undefined) delete env.NODE_ENV; else env.NODE_ENV = nodeEnv;
  const out = execFileSync(process.execPath, ['-e',
    `console.log(require(${JSON.stringify(mod)}).getNow().toISOString())`], { env }).toString().trim();
  return out;
};
assert.strictEqual(probe('test'), '2020-03-05T10:00:00.000Z');
assert.strictEqual(probe('development'), '2020-03-05T10:00:00.000Z');
for (const e of ['production', undefined, 'staging']) {
  const out = probe(e);
  assert.notStrictEqual(out, '2020-03-05T10:00:00.000Z', `FAKE_NOW ${e} ortamında yok sayılmalı`);
  assert.ok(Math.abs(new Date(out) - Date.now()) < 60000);
}
assert.ok(Math.abs(getNow() - Date.now()) < 60000 || process.env.KUTUPHANEMIZ_FAKE_NOW);

console.log(`academic year tests passed (TZ=${process.env.TZ || 'default'}, ${cases.length} vaka)`);
