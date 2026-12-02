# Quản lý tài sản · TVE-HCM

Web app quản lý thiết bị của Taikisha Vietnam Engineering – Chi nhánh HCM: ai đang giữ, đặt ở đâu, tình trạng ra sao, đã qua tay những ai. Mỗi thiết bị có một tem QR; quét bằng điện thoại sẽ mở đúng hồ sơ thiết bị (phải đăng nhập).

App **không lưu số tiền** (nguyên giá, khấu hao, giá trị còn lại) và **không có bảo trì / bảo hành**. Thiết bị hỏng chuyển sang *Hỏng* rồi thanh lý.

Chạy trên GitHub Pages (web tĩnh) + **Firebase** (đăng nhập + cơ sở dữ liệu Firestore). Dữ liệu không nằm trong repo.

## Chức năng

| Mục | Nội dung |
| --- | --- |
| Bảng điều khiển | Số tài sản theo tình trạng, việc cần xử lý (mượn quá hạn, hỏng chờ thanh lý, thất lạc, nhân viên nghỉ còn giữ tài sản, đợt kiểm kê chưa áp dụng, biên bản chưa có bản ký) |
| Danh sách tài sản | Cột theo FA master list; nhóm theo Site Manager / vị trí-dự án / phòng ban / nhóm tài sản / người dùng; lọc theo nhóm, Type of FA (FA/EQ/OT), tình trạng khấu hao (còn / hết / không khấu hao, tính từ Months + Date of using, không ghi tiền); nhập-xuất Excel đúng form; chọn nhiều để in tem, cấp phát, luân chuyển |
| Hồ sơ tài sản `#/a/<mã>` | Thông tin, người đang giữ, mã QR, thao tác nhanh, lịch sử đầy đủ; ghi kết quả kiểm kê khi có đợt đang mở |
| Cấp phát & luân chuyển | Cấp phát → in **IT Equipment Delivery Card (GA-IT-A10-1)**, mỗi thiết bị một thẻ. Luân chuyển sang dự án / phòng ban → thư ký nhập thông tin mới (**Changing**: From date, Current Location, User, Site Manager, Job for Dept.), danh sách tài sản giữ thông tin cũ và hiện thông tin mới ở các cột Changing cuối bảng cho tới khi Phụ trách tài sản **chốt**; in **Fixed Asset & Equipment Hand-over Memo**. Thu hồi → in memo phần Return to GA/EC. Gắn link bản đã ký |
| Mượn trả | Cho mượn có hạn trả, cảnh báo quá hạn, nhận trả |
| Thanh lý | Hình thức, lý do, số quyết định (không có tiền); in **List of no use & broken FA/EQ (BR-03-F15)**, A4 ngang |
| Kiểm kê | Đợt kiểm kê theo phạm vi (tất cả / phòng ban / vị trí / loại), ghi Có mặt / Thiếu / Hỏng / Sai vị trí, áp dụng kết quả vào sổ, biên bản |
| Nhân viên | Danh sách, tài sản đang giữ, in danh sách tài sản đang giữ, nhập-xuất Excel |
| Báo cáo, Tem QR | Đếm theo phòng ban / loại / nhóm / vị trí / người giữ; in tem QR trên giấy decal A4 |
| Danh mục, Mẫu biên bản | Loại tài sản (kèm tiền tố mã), phòng ban, vị trí, nhà cung cấp…; sửa chữ trên biên bản |
| Phân quyền, Nhật ký, Cài đặt | Chỉ Quản trị |

Vai trò: **Quản trị** (toàn quyền), **Phụ trách tài sản** (mọi nghiệp vụ, chốt luân chuyển; không vào Cài đặt / Phân quyền / Nhật ký), **Thư ký** (nhập đề nghị luân chuyển, ghi kiểm kê; không tự cập nhật sổ), **Kiểm kê** (xem và ghi kết quả kiểm kê).

Mã tài sản gợi ý theo kiểu mã TVE: `<tiền tố loại><mã site><5 số>`, ví dụ `PCHCM00001`, `SWHCM00012`. Tiền tố sửa trong Danh mục, mã site trong Cài đặt. Mã nhập tay (kể cả dạng cũ như `PC-200824HCM-0546`) vẫn dùng được.

## Cài đặt Firebase (làm một lần, khoảng 10 phút)

Khi `js/firebase-config.js` còn để `null`, app chạy ở **chế độ dùng thử**: dữ liệu chỉ nằm trong trình duyệt đang mở.

1. Vào <https://console.firebase.google.com> → **Add project** → đặt tên, ví dụ `qlts-tve-hcm` (có thể tắt Google Analytics).
2. **Build → Authentication → Get started → Sign-in method → Email/Password → Enable → Save.**
3. **Authentication → Settings → Authorized domains → Add domain:** `ahntuan13.github.io`.
4. **Build → Firestore Database → Create database** → chọn location `asia-southeast1` (Singapore) → **Production mode**.
5. **Firestore → Rules:** xoá nội dung cũ, dán toàn bộ file [`firestore.rules`](firestore.rules) → **Publish**.
6. **Project settings (bánh răng) → General → Your apps → biểu tượng `</>` (Web)** → đặt tên app → **Register app** → copy khối `firebaseConfig`.
7. Dán khối đó vào `js/firebase-config.js` (thay `null`), commit lên `main`.
8. Mở <https://ahntuan13.github.io/faeq-manager/> → màn hình **Thiết lập lần đầu** → tạo tài khoản Quản trị đầu tiên. Sau đó vào **Phân quyền** tạo tài khoản cho người khác.

Gói miễn phí (Spark) đủ cho vài nghìn thiết bị. Web config không phải mật khẩu; bảo mật nằm ở đăng nhập + `firestore.rules`. Mỗi người nên có tài khoản riêng.

## Bắt đầu dùng

1. **Cài đặt:** tên công ty, địa chỉ, mã site (`HCM`), kho mặc định, khổ tem A4.
2. **Danh mục:** loại tài sản + tiền tố mã, phòng ban, vị trí.
3. **Nhân viên:** thêm tay hoặc *Nhập từ Excel* (có file mẫu). Đánh dấu người *Quản lý kho*.
4. **Tài sản:** *Nhập từ Excel* chọn thẳng file FA master list (sheet `Data`, tiêu đề No · Group · FA Name · New code · Serial Number · Type of FA · Quantity · Status · Months · Date of using · Date of ending · Curent Location · User · Site Manager). Cột Group được gộp về 14 nhóm tài sản; dòng chưa có New code có thể để app tự cấp mã. Status: Use → Đang sử dụng, Spare → Spare / trong kho, Broken → Hỏng.
5. **Tem QR:** chọn tài sản → In tem → chọn ô bắt đầu (dùng tiếp tờ decal in dở). In tỉ lệ 100%.

## Cấu trúc

```
index.html              trang duy nhất (hash routing: #/assets, #/a/<mã>, …)
css/app.css
js/firebase-config.js   web config Firebase (null = dùng thử)
js/backend.js           Firebase Auth + Firestore, hoặc localStorage khi dùng thử
js/core.js              trạng thái, hằng số, tiện ích, thao tác ghi dữ liệu
js/pages-ops.js         tổng quan, tài sản, cấp phát/thu hồi, mượn trả, thanh lý
js/pages-admin.js       kiểm kê, nhân viên, báo cáo, tem QR, danh mục, mẫu, phân quyền, nhật ký, cài đặt
js/print.js             biên bản và tem QR (mở cửa sổ in)
firestore.rules         quy tắc bảo mật Firestore
```

Collections Firestore: `assets` (id = mã tài sản), `employees` (id = mã NV), `transfers`, `loans`, `disposals`, `audits`, `history`, `config/{lists,settings,templates}`, `users`, `logs`, `counters`, `meta/app`.

Thư viện qua CDN: Firebase JS SDK 10, qrcode-generator, SheetJS.
