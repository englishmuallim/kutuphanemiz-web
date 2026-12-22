# AGENTS.md

## Project overview
This repository is a library-management application with:
- a Node.js/Express backend under `src/`
- static frontend assets served from the repo root (`index.html`, `js/`, `css/`)
- Supabase as the primary data layer via `src/api/supabase.js`
- a legacy root-level server implementation (`server.js`) that was used in the initial Google Sheets prototype and is now completely inactive
- `main.js` is effectively empty and not used by the active app

The active server entry is `src/server.js`, and all API routes are mounted from `src/routes/index.js`.

> Critical: the root-level `server.js` is legacy/dead code. It uses `google-spreadsheet` and the old Google Sheets workflow. It must not be used as the active runtime, and it should be treated as reference-only, never as a target for new edits.

## Start and validate
Use these commands from the repo root:

```bash
npm install
npm start
# or
node src/server.js
```

Development watch mode is available:

```bash
npm run dev
```

## Key files
- `src/server.js` — Express app bootstrap and static file hosting
- `src/routes/index.js` — API route registration
- `src/controllers/libraryController.js` — backend business logic for auth, books, students, teachers, reports, and settings
- `src/api/supabase.js` — Supabase client initialization
- `index.html` and `js/` — frontend UI entry points
- `package.json` — project scripts and dependencies

## Architecture notes
- The backend serves the frontend statically from the repo root:
  - `app.use(express.static(path.join(__dirname, '../')))` in `src/server.js`
- API routes are grouped under `/api` and handled by `src/controllers/libraryController.js`
- Environment variables are expected from the repo-root `.env` file, and `src/api/supabase.js` loads them with `dotenv`
- Many controller methods interact directly with Supabase tables (`schools`, `users`, `books`, `students`, `transactions`, etc.)

## Staff password policy
- `src/utils/staffPasswordPolicy.js` defines `validateStaffPassword(newPassword, { username })` — the min-length/letter/digit rule (and "not same as username" check) applied whenever a personal staff/teacher/admin password is set or changed (`saveTeacher`, `updatePassword`, `changeStaffPassword` in `libraryController.js`). It must stay behaviorally identical to the same-named file in the Deneliz project (shared `users` table/rule).
- `STAFF_PASSWORD_POLICY_ENFORCE_FROM` (env var, `YYYY-MM-DD`, Europe/Istanbul day) turns on *forced* password-change-at-login for staff whose current password doesn't meet the rule. Undefined/empty/invalid = enforcement is fully off and behavior is unchanged. When set and reached, `/api/login` (staff branch) returns `status: 'password_change_required'` with a short-lived, single-purpose `passwordChangeToken` instead of a normal session ticket; `POST /api/changeStaffPassword` consumes that token to set a compliant password and issue a real session ticket. Duty (nöbetçi) logins and magic-login are never subject to this (no personal password involved).
- The plaintext `users.password` column migration is complete: this project's code no longer reads or writes it anywhere — every write (`saveTeacher`, `updatePassword`, `changeStaffPassword`) explicitly sets `password: null`, and every read path (`verifyStaffPassword`, login's candidate query, `computeUserPv` in `src/utils/sessionToken.js`) uses `password_hash` only. The pv (ticket fingerprint) source is `password_hash` exclusively.

## Kitap/işlem uçlarında rol ve yetki
- Kitap envanterine yazan uçlar (`addBook`, `bulkAddBooks`, `checkBookBarcodes`, `bulkDeleteBooks`, `updateBook`, `deleteBook`) yalnızca yöneticiye açıktır (`isAdmin(auth)`, diğerlerine 403). `bulkDeleteBooks` yalnızca raftaki (`status = 'available'`) kitapları siler. `deleteBook`/`deleteTeacher` da `isAdmin(auth)` kullanır (`auth.role` doğrudan karşılaştırılmaz).
- `kitapVer`, `kitapVerPreflight`, `kitapAl`, `setReadingStatus`, `undo` öğretmene kapalıdır (403); yönetici ve nöbetçi açıktır.
- `undo`: `borrow_date` ('ver') / `return_date` ('al') 10 dakikadan eskiyse işlem yapılmaz (`UNDO_WINDOW_MS`); tüm sorgu ve yazmalar `school_id` filtrelidir. Eşleşen işlem yoksa (veya `type` geçersizse) yazmadan `Geri alınacak işlem bulunamadı.` hatası döner; başarı mesajı yalnızca gerçek geri almada gelir. `type='al'` için kitap `available` değilse (başkasına verilmiş) yazmadan hata döner.
- `getGlobalBooks` (`POST /api/globalBooks`) geçerli bilet ister; kitap adını tüm okullarda arar, yalnızca `book_name` döndürür.
- `updateBook`: barkod `cleanBarcode` ile temizlenir, okul içinde benzersiz olmalıdır, emanetteki kitabın barkodu değiştirilemez; `page_count` boş ya da 1–10000 tam sayı olmalıdır.

## Hesabım (self-service account) uçları
- `POST /api/getMyAccount` and `POST /api/updateMyAccount` (`libraryController.js`) let a logged-in admin/teacher view and edit **only their own** `full_name`/`email`/`phone`/password — never another user's row.
- The acting user's row is identified **only** via `getSchoolAuth`'s `auth.uid`, which itself comes only from the verified ktToken payload (`payload.uid`), never from the request body. Duty/magic tickets have no `uid` and are rejected by these two endpoints.
- `updateMyAccount` uses an explicit allowlist of body fields; any other field (`role`, `kt_role`, `ktRole`, `ktClasses`, `classTeacherOf`, `username`, `id`, `app_roles`, `school_id`, ...) in the request body is rejected with 400, never silently dropped.
- Changing email or password requires `currentPassword` (checked via `verifyStaffPassword`); changing only name/phone does not. Email uniqueness is checked school-scoped (same `school_id`), case-insensitive — consistent with how `login`/`findLibraryUserForReset` already resolve identity per-school rather than globally.

## Academic year (calendar-derived)
- The academic year runs **1 July – 30 June** and is computed from the **Europe/Istanbul calendar day**, independent of the server's time zone. Single source: `src/utils/academicYear.js` (pure functions, no DB access). Exports: `getNow` (current time; `KUTUPHANEMIZ_FAKE_NOW` is honored **only** when `NODE_ENV` is `development` or `test`, never otherwise), `getIstanbulDateParts`, `getCurrentAcademicYear` (month >= 7 → `Y-(Y+1)`, else `(Y-1)-Y`), `getClosingAcademicYear` (`(Istanbul calendar year − 1)-(year)`, independent of the month), `getAcademicYearEndYear` (`"2025-2026"` → `"2026"`, invalid → `null`; also re-exported by `studentUtils.js`), `getAcademicYearRange` (`"2025-2026"` → `{startDate:'2025-07-01', endDate:'2026-06-30'}`; invalid or non-consecutive → `null`). Tests: `node test-academic-year.js` (DB-free; run it under `TZ=UTC`, `TZ=Europe/Istanbul` and `TZ=America/Los_Angeles` — results must be identical).
- The "Aktif Eğitim-Öğretim Yılı" school setting was **removed**. The `schools.active_academic_year` column still exists in the shared database (Deneliz shares it) but this project **never reads or writes it** — do not start reading/writing it again (no `updateAcademicYear` endpoint, no settings card, `getSettings` does not return it).
- Where the year is used: `kitapVer` stores `getCurrentAcademicYear()` in `transactions.academic_year` (1 July starts the new year); report/log windows (`getReport`, `getLogs`) and the external-book minimum read date (`getActiveAcademicYearStart`) go through `getAcademicYearDates(yearString)` in `libraryController.js`, which uses a valid consecutive `"YYYY-YYYY"` request value if given and otherwise falls back to the calendar's current year (the frontend does not send one today).
- **Bulk class promotion ("Sınıfları Atlat")** uses the **closing year** (`getClosingAcademicYear`): from August–December 2026 it is `2025-2026`, on 1 January 2027 it becomes `2026-2027`. `schools.last_promotion_academic_year` stores the closing year of the last run and is **shared with Deneliz**. The archive suffix appended to `student_no` is the **end year** of the closing year (no separator; closing year `2025-2026` → `"130"` becomes `"1302026"`). Flow: `POST /api/promoteStudentsPreview` (admin only, read-only — contains no write call; same `buildPromotionPlan` as the real run) → SweetAlert2 window showing closing year/counts, user types `ONAYLIYORUM` → `POST /api/promoteAllStudents` with a **required** `confirmedClosingYear`. If it is missing or differs from the server's `getClosingAcademicYear()`, the server answers HTTP 409 and writes nothing. If `last_promotion_academic_year` already equals the closing year and `force !== true`, the response is `requiresConfirmation: true`; the client then asks again and resends with `force: true` and the same `confirmedClosingYear`. After a successful run the server writes `last_promotion_academic_year = closingYear` (a failure of that write is only logged, the response stays successful).
- Single-student archive (`archiveStudent` in `studentManagementController.js`) uses the **current** academic year (`getCurrentAcademicYear()`): `student_no` + end year, no separator. `restoreStudent` removes the last 4 characters. Because bulk promotion uses the closing year and single archive uses the current year, between August and December the two suffixes can differ by one year — this is a **known, accepted** difference.
- **Known limitations (to-do list, not fixed):** bulk promotion is not atomic (it runs per-row `update` calls via `Promise.all`; a partial failure can leave a partial state) and there is no lock against double clicks or concurrent runs from multiple admins (the `last_promotion_academic_year` check is read-then-write).
- **Rapor Al yıl seçici / arşivli öğrenciler:**
  - `POST /api/getReport` isteğe bağlı `academicYear` alır. Alan **hiç yoksa** (undefined/null/boş) güncel yıl kullanılır; alan **varsa** ardışık `"YYYY-YYYY"` olmalı ve gelecek bir yıl olmamalı, aksi halde `{status:'error', message:'Geçersiz akademik yıl.'}` (HTTP 200). Bu doğrulama yalnızca `getReport` içindedir; `getAcademicYearDates` ve `getLogs` davranışı değişmedi. Yanıta çözümlenen yıl `academicYear` olarak eklenir.
  - `activeOnly === true` (yalnızca kesin boolean `true`) ise hem `transactions` hem `external_books` sorgusunda yalnızca `students.is_active = true` ve `grade` ≠ 13 ("Mezun") öğrenciler dahil edilir; `grade` NULL olanlar korunur (`students.or=(grade.is.null,grade.neq.13)`). Yoksa/false ise filtre yoktur. Yalnızca "Kitap Kurtları" (`getLeaderboard`) `activeOnly:true` gönderir ve yıl göndermez; Rapor Al göndermez (geçmiş yılda arşivli öğrenci görünmelidir).
  - Her öğrenci satırında `archived` (`students.is_active === false`) döner; arayüz "Arşiv" rozeti gösterir ve arşiv ekini (numara `/20\d\d$/` ile bitiyorsa son 4 hane) yalnızca görünümde gizler (`data-student-no` ham numara kalır).
  - `POST /api/getReportYears`: nöbetçi için `{data:[], hidden:true}`; diğerleri için okulun en eski iade edilmiş `return_date` ve en eski `external_books.read_date` kaydından (İstanbul gününe göre, `academicYear.js` ile) güncel yıla kadar yeniden→eskiye `"YYYY-YYYY"` listesi + `current`. Kayıt yoksa yalnızca güncel yıl; 2000 öncesi/gelecek kayıtlar kırpılır. Rapor Al formu açılınca (`showYonetimForm('report')` → `loadReportYears`) `#reportYear` doldurulur.
  - Geçmiş yıl raporlarında öğrencinin sınıfı **bugünkü** sınıftır (işlemler sınıfı saklamaz); rapor çıktısında bu not yazdırılır. `getBorrowedReport`, `overdue` ve `getLogs` bu değişikliklerden etkilenmez; emanet/geciken listelerinde arşivli öğrenci görünmeye devam eder.
- When `js/api-client.js` (or `ktAuth.js` / `ui.js`) changes, bump the `?v=...` query parameter of its `<script>` tag in `index.html` (pattern `YYYYMMDD` + letter, e.g. `20261219a`); otherwise browsers may keep using the cached old file.

## Workflow conventions
- Prefer small, targeted edits close to the relevant feature area rather than broad refactors
- When changing backend behavior, look at the matching route in `src/routes/index.js` and the controller method in `src/controllers/libraryController.js`
- Keep the frontend and backend contracts aligned: request/response shapes are often consumed directly in `js/`
- User-facing notices and confirmations are shown **only with SweetAlert2** (`Swal.fire`); never use native `alert`/`confirm`/`prompt`. Server-provided text must be HTML-escaped before it is put into a SweetAlert2 `html:` string (or passed via `text:`).
- Keep secrets in `.env`; do not hardcode credentials or tokens in source files
- Prefer updating existing patterns and naming conventions already used in the controller file over introducing a new style

## Gizli bilgi kuralı
- `.env` dosyasının içeriğini hiçbir komutla çıktıya yazdırma: `cat`, `grep`, `sed`, `head`, `tail`, `echo`, dotenv çıktısı, `console.log` ile `process.env` yazdırma dahil. Env değişkenlerini kontrol etmen gerekirse sadece "tanımlı mı" ve "uzunluk" bilgisini göster (örn. `SESSION_SECRET`: tanımlı, uzunluk 64).
- `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SESSION_SECRET`, `KT_SESSION_SECRET`, `SUPER_ADMIN_PASS`, API anahtarları (BREVO, OPENROUTER, GEMINI vb.) ve benzeri tüm gizli değerler raporda, test çıktısında, hata mesajında veya log'da ASLA görünmemeli. Bir değer yanlışlıkla çıktıya düşerse bunu hemen kullanıcıya bildir.
- Kullanıcı şifreleri, hash'ler, oturum bilgileri (`connect.sid` cookie değerleri dahil), magic token'lar ve biletler de raporlara yazılmamalı. Gerekiyorsa sadece "var/yok", uzunluk veya ilk birkaç karakter gibi maskelenmiş bilgi ver.
- Öğrenci kişisel verileri (ad-soyad, öğrenci numarası, fotoğraf bağlantıları vb.) de rapor ve çıktılarda yazdırılmaz; gerekirse yalnızca sayı/özet veya sahte test verisi göster. Genel kural: rapor ve çıktılarda hassas veri (`.env` içeriği, veritabanı URL'leri ve anahtarları, parolalar, session cookie'leri, öğrenci kişisel verileri) ASLA yazdırılmaz.
- Test betiklerinde gizli değerleri sadece `process.env` üzerinden oku, hiçbir dosyaya, çıktıya veya rapora kopyalama.
- Genel olarak komut çıktısı raporlanırken içinde yukarıdakilerden biri varsa o satırı maskeleyerek raporla.

## Database (Supabase) - Shared with Deneliz
This Supabase database is shared with a separate project named Deneliz (exam/test analysis app). Shared tables must be treated as cross-project data and edited carefully.

### Shared tables
- `schools` — SHARED
- `students` — SHARED
- `users` — SHARED
- `session` — SHARED

### Kütüphanemiz-specific columns
In `schools`, these columns belong to this project and are relevant to Kütüphanemiz:
- `kt_pass` — legacy field, no longer referenced anywhere in the code (the old ticket-less admin fallback and `changePassword` that used it were both removed). The column itself still exists in the database with its old values; it is slated for removal but has not been dropped.
- `kt_status`
- `kt_settings`
- `kt_start_date`
- `kt_end_date`

In the same table, columns with the `nt_` prefix belong to Deneliz and must not be modified by this project.

`kt_settings` is a JSONB configuration object used by this app, with fields such as:
- `staff_pass_mode` (`dynamic` / `fixed`)
- `daily_staff_names`
- `daily_staff_password`
- `daily_pass_date`
- `lib_open_time`
- `lib_close_time`
- `max_borrow_limit`
- `dynamic_rules` with layered logic like `min_days`, `max_days`, and `max_pages` for page-based borrowing duration rules

### Project-exclusive tables
- `books` — THIS PROJECT ONLY; Deneliz does not access these
- `transactions` — THIS PROJECT ONLY; Deneliz does not access these

### external_books (okul dışı kitaplar) — Kütüphanemiz yazar, Deneliz okur
- `external_books`: öğrencinin okul kütüphanesi dışından okuduğu kitaplar. **Kütüphanemiz yazar (yalnızca yönetici), Deneliz okur.** Envantere (`books`) ve ödünç/iade akışına (`transactions`) girmez.
- Sütunlar: `id`, `school_id`, `student_id` (öğrenci silinince `on delete cascade`), `book_name`, `author`, `category`, `page_count` (1–5000, uygulama 1–2000 uygular), `read_date` (DATE, Türkiye takvim günü), `admin_note`, `created_by`/`created_by_name`/`created_at`, `updated_by`/`updated_at`.
- Her kayıt **tam kitap ve tam sayfa** sayılır; okuma durumu (beyan) ayarından bağımsızdır, `computeReadPages`'e girmez. Ay ve akademik yıl filtreleri `read_date`'e göre çalışır (okul kitaplarında `return_date`).
- ⚠️ **`admin_note` (örn. ay sonu komisyon test sonucu) Deneliz tarafında öğrenciye ve öğretmene GÖSTERİLMEMELİDİR.** Yalnızca yönetici görebilir. Kütüphanemiz de bu alanı ve `externalId`'yi yalnızca yöneticiye döndürür.
- RLS açık, politikasız (diğer tablolarla aynı düzen; sunucu service role ile bağlanır). `school_id` ile `student_id`'nin aynı okula ait olması veritabanında değil sunucuda (`students` sorgusu `school_id` ile) zorlanır.
- API: `addExternalBook`, `updateExternalBook`, `deleteExternalBook`, `getExternalBookCategories` — hepsi sunucuda `isAdmin` ile korunur.

### Critical warning
- `schools`, `students`, `users`, and `session` are shared across this project and Deneliz. Any change in these tables can affect both applications.
- Teacher/admin authentication data in `users` is currently shared/common across both apps. This may be separated later, but the current runtime behavior assumes they are common.
- Do not make schema or row-level changes in shared tables without confirming the impact on Deneliz.
- Default rule: if a field or table is shared, treat it as cross-project data and avoid modifications unless the task is explicitly about shared auth/system behavior.

## Common pitfalls
- The root-level `server.js` is legacy/dead code; it uses `google-spreadsheet` and predates the Supabase-based app. It is reference-only and must not be used as the active runtime.
- `main.js` is empty and unused.
- Some old code paths still reference Google Sheets and `google-spreadsheet`. The active backend is the Supabase-based implementation, so prefer the Supabase path unless the task explicitly targets the legacy Google Sheets flow.
- Accessing Supabase without valid environment variables will fail at runtime; confirm `.env` is present and populated before debugging app logic.

## When making changes
- Verify the affected route or script with the smallest relevant run command
- If the task is about the library data flow, inspect the matching controller method and then validate with the app startup or targeted API call
- If adding a new API endpoint, register it in `src/routes/index.js` and implement the handler in `src/controllers/libraryController.js`

## Related docs
- `README.md` for project-level notes and usage context
- `package.json` for available scripts
