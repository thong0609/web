# Deploy lên Vercel

Deploy từ thư mục `rbac-app` (thư mục có `server.js` và `package.json` ở cấp gốc).
Frontend và API dùng chung địa chỉ; không cần sửa URL trong frontend.

## Database

Cần MongoDB online, ví dụ MongoDB Atlas. Database local trong Docker không thể
được Vercel truy cập trực tiếp. Tạo database đích mới, rỗng; cấu hình người dùng
database và quyền truy cập mạng phù hợp với hosting.

Để giữ tài khoản, mật khẩu, vai trò và quyền hiện tại, đặt biến môi trường
`MONGODB_TARGET_URI` trong phiên làm việc rồi chạy `npm run migrate`.
Script đọc database nguồn từ `backend/.env`, giữ nguyên dữ liệu nguồn, sao chép
document cùng `_id` và index, đồng thời kiểm tra số lượng bản ghi.
Script từ chối database đích đã có collection. Nếu chuyển dữ liệu thất bại giữa
chừng, kiểm tra database đích trước khi chạy lại.

Không chạy `backend/seed.js` lên database có dữ liệu cần giữ: seed xóa dữ liệu cũ.
Không lưu URI hoặc token thật vào tài liệu hay Git.

## Vercel

1. Đăng nhập bằng `npx vercel login`.
2. Cấu hình project dùng thư mục gốc `rbac-app`, framework Express, Node.js 22,
   lệnh cài đặt `npm ci`, lệnh build `npm run build`.
3. Đặt biến môi trường production: `MONGODB_URI` trỏ tới database online,
   `JWT_SECRET` là chuỗi bí mật mạnh, và `ACCESS_TOKEN_TTL=3600`.
   Giữ JWT_SECRET hiện tại nếu cần xác minh token đã cấp trước đó.
   Khi frontend và backend cùng origin, không cần mở rộng CORS.
4. Chạy `npx vercel --prod`.
5. Xác minh trang chủ, đăng nhập, `/api/v1/me`, danh sách người dùng, vai trò,
   quyền và việc từ chối yêu cầu chưa đăng nhập trên URL production.

`npm run build` chép frontend hiện có sang `public/index.html` để Vercel phục vụ
file tĩnh. API tái sử dụng kết nối MongoDB trong mỗi instance.
`.vercelignore` loại file môi trường, log, ảnh chụp và database dump khỏi upload.

Giới hạn hiện tại: bộ đếm đăng nhập sai lưu trong RAM theo từng instance;
trên hosting nhiều instance, giới hạn này không được chia sẻ toàn hệ thống.

## Deployment hiện tại

- Production: https://it4409-rbac-web.vercel.app
- Project: `thong5/it4409-rbac-web`.
- Database: MongoDB Atlas `it4409-rbac-db`, gói FREE, Singapore.
- Đã chuyển và xác minh 7 người dùng, 5 vai trò, 10 quyền từ database local.
- Build Vercel đã thành công. Kiểm tra trực tiếp URL công khai đã qua: trang chủ,
  đăng nhập và hồ sơ cho admin/auditor/member; API danh sách người dùng, vai trò,
  quyền cho admin; chặn API chưa đăng nhập; chặn member đọc danh sách người dùng;
  chặn auditor tạo người dùng.
- Truy cập production không yêu cầu đăng nhập Vercel.

Database online hoạt động độc lập với Docker trên máy local. Sau migration,
database local và online là hai bản riêng; thay đổi dữ liệu không tự đồng bộ.
Chạy lại `npx vercel --prod` từ thư mục này để cập nhật code trên production.
