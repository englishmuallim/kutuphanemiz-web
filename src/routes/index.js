const express = require('express');
const router = express.Router();
const libraryController = require('../controllers/libraryController');
const studentManagementController = require('../controllers/studentManagementController');
const studentPhotoController = require('../controllers/studentPhotoController');

// Kullanıcı & Oturum İşlemleri
router.post('/login', libraryController.login);
router.post('/magic-login', libraryController.magicLogin); // YENİ: Bilet kapısı
router.post('/session', libraryController.session); // YENİ: Sadece bilet ile oturum doğrulama

// Şifre Sıfırlama İşlemleri
router.post('/forgotPassword', libraryController.forgotPassword);
router.post('/verifyResetCode', libraryController.verifyResetCode);
router.put('/updatePassword', libraryController.updatePassword);
router.post('/changeStaffPassword', libraryController.changeStaffPassword); // YENİ: zorunlu şifre değişimi (pwchange bileti)

// Hesabım (kendi profil/şifre güncelleme) — YENİ
router.post('/getMyAccount', libraryController.getMyAccount);
router.post('/updateMyAccount', libraryController.updateMyAccount);


// İstatistik & Gösterge Paneli
router.post('/stats', libraryController.stats);
router.post('/getClasses', libraryController.getClasses);
router.post('/stats', libraryController.stats);
router.post('/statDetails', libraryController.statDetails);
router.post('/overdue', libraryController.overdue);
router.post('/getReport', libraryController.getReport);
router.post('/getBorrowedReport', libraryController.getBorrowedReport);

//  Kitap ve Emanet İşlemleri 
router.post('/addBook', libraryController.addBook);
router.post('/kitapVer', libraryController.kitapVer);
router.post('/kitapVerPreflight', libraryController.kitapVerPreflight);
router.post('/kitapAl', libraryController.kitapAl);
router.post('/undo', libraryController.undo);
router.post('/sorgula', libraryController.sorgula);
router.post('/setReadingStatus', libraryController.setReadingStatus);

// Okul dışı (dış) kitaplar — 4 uç da sunucuda yalnızca yönetici (isAdmin)
router.post('/addExternalBook', libraryController.addExternalBook);
router.post('/updateExternalBook', libraryController.updateExternalBook);
router.post('/deleteExternalBook', libraryController.deleteExternalBook);
router.post('/getExternalBookCategories', libraryController.getExternalBookCategories);

// Öğrenci İşlemleri
router.post('/addStudent', libraryController.addStudent);
router.post('/students/bulk', libraryController.bulkAddStudents);
router.post('/updateStudent', libraryController.updateStudent);
router.post('/searchStudentsAdvanced', libraryController.searchStudentsAdvanced);
router.post('/updateStudentDetailed', libraryController.updateStudentDetailed);
router.get('/globalBooks', libraryController.getGlobalBooks);
router.post('/books/bulk', libraryController.bulkAddBooks);
router.post('/books/check-barcodes', libraryController.checkBookBarcodes);
router.post('/books/bulk-delete', libraryController.bulkDeleteBooks);
router.post('/archive', libraryController.archiveRecord);

// Kitap Arama, Düzenleme, Silme
router.post('/searchBooks', libraryController.searchBooks);
router.post('/updateBook', libraryController.updateBook);
router.post('/deleteBook', libraryController.deleteBook);

// Ayarlar
router.post('/getSettings', libraryController.getSettings);
router.post('/updateSettings', libraryController.updateSettings);
router.post('/updateAcademicYear', libraryController.updateAcademicYear); // YENİ: Eğitim Yılı
router.post('/promoteStudentsPreview', libraryController.promoteStudentsPreview); // Sınıf atlatma önizlemesi (salt-okunur)
router.post('/promoteAllStudents', libraryController.promoteAllStudents); // YENİ: Sınıf Atlatma
// YENİ: Okul Logosu Yükleme - ham binary body, bu route'a özel raw parser
router.post('/uploadSchoolLogo', express.raw({ type: '*/*', limit: '1mb' }), libraryController.uploadSchoolLogo);

// Öğretmen İşlemleri Modülü
router.post('/getTeachers', libraryController.getTeachers);
router.post('/saveTeacher', libraryController.saveTeacher);
router.post('/deleteTeacher', libraryController.deleteTeacher);

router.post('/getStudentByNo', libraryController.getStudentByNo);

// İşlem Geçmişi
router.post('/getLogs', libraryController.getLogs);

// Öğrenci İşlemleri (Geniş Ekran) Sayfası - YENİ
router.post('/listStudents', studentManagementController.listStudents);
router.post('/getActiveStudentRoster', studentManagementController.getActiveStudentRoster);
router.post('/getStudentPhotoStats', studentManagementController.getStudentPhotoStats);
router.post('/getGradeOptions', studentManagementController.getGradeOptions);
router.post('/bulkTransferStudents', studentManagementController.bulkTransferStudents);
router.post('/archiveStudent', studentManagementController.archiveStudent);
router.post('/restoreStudent', studentManagementController.restoreStudent);
router.post('/deleteStudent', studentManagementController.deleteStudent);

// Öğrenci Fotoğrafı - YENİ
// Ham binary body (logo yüklemedeki gibi, bu route'a özel raw parser)
router.post('/uploadStudentPhoto', express.raw({ type: '*/*', limit: '300kb' }), studentPhotoController.uploadStudentPhoto);
router.post('/deleteStudentPhoto', studentPhotoController.deleteStudentPhoto);
router.post('/getStudentPhotoUrl', studentPhotoController.getStudentPhotoUrl);

module.exports = router;