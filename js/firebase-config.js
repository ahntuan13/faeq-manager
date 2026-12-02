// Dán web config của Firebase project vào đây (Firebase console → Project settings → Your apps → Web app).
// Để null thì app chạy ở chế độ DÙNG THỬ: dữ liệu chỉ lưu trong trình duyệt của máy đang mở.
// Web config không phải mật khẩu: bảo mật nằm ở Firebase Authentication + firestore.rules.
export const firebaseConfig = null;
/* Ví dụ:
export const firebaseConfig = {
  apiKey: "AIza...",
  authDomain: "qlts-tve-hcm.firebaseapp.com",
  projectId: "qlts-tve-hcm",
  storageBucket: "qlts-tve-hcm.appspot.com",
  messagingSenderId: "1234567890",
  appId: "1:1234567890:web:abcdef"
};
*/
