# Ex3 – Fullstack RBAC (Quản lý người dùng & phân quyền)

```
rbac-app/
├── backend/        Express 5 + Mongoose (API http://localhost:3001/api/v1)
├── frontend/       index.html (React CDN + Axios)
├── postman/        RBAC.postman_collection.json (T01–T24 + kiểm tra bổ sung)
└── screenshots/    Ảnh giao diện theo từng vai trò
```

## Chạy backend

```bash
cd backend
npm install
cp .env.example .env      # sửa MONGODB_URI, JWT_SECRET
node seed.js              # XÓA dữ liệu cũ và tạo lại: 10 quyền, 5 vai trò, 7 người dùng
npm start
```

MongoDB local nhanh bằng Docker: `docker run -d --name rbac-mongo -p 27017:27017 mongo:7`
rồi đặt `MONGODB_URI=mongodb://127.0.0.1:27017/it4409_rbac`.

## Chạy frontend

Mở `frontend/index.html` bằng VS Code Live Server (`http://127.0.0.1:5500`), hoặc chạy
`python -m http.server 5500 --bind 127.0.0.1` trong thư mục `frontend/`.
Không mở bằng `file://` (CORS chặn origin null). Đổi backend: chỉ sửa `API_BASE`.

## Tài khoản mẫu (seed.js)

| Vai trò      | Email                    | Mật khẩu      |
|--------------|--------------------------|---------------|
| super-admin  | 20225000@sis.hust.edu.vn | Admin@2026    |
| user-manager | 20225001@sis.hust.edu.vn | Manager@2026  |
| auditor      | 20225002@sis.hust.edu.vn | Auditor@2026  |
| member       | 20225003@sis.hust.edu.vn | Member@2026   |
| member + tro-giang (vai trò tự tạo) | 20225004@sis.hust.edu.vn | Member@2026 |

> **Cần sửa trước khi nộp:** mảng `USERS` trong `backend/seed.js` phải là dữ liệu thật (mục 1.11):
> bạn là người đầu tiên (super-admin), các thành viên nhóm BTL (user-manager, auditor), các bạn ngồi
> xung quanh (member). Sau khi sửa email/mật khẩu, cập nhật các biến `saEmail`, `umEmail`… trong Postman collection.

## Postman

Import `postman/RBAC.postman_collection.json` → Run collection. Thư mục "00 Chuẩn bị token" tự đăng nhập
4 vai trò và lưu token/ID vào biến collection. Nên chạy `node seed.js` trước mỗi lần chạy toàn bộ.

## Phần mở rộng đã làm

- Giới hạn đăng nhập sai: 5 lần / 15 phút theo email → `429 TOO_MANY_ATTEMPTS` (+ `Retry-After`)
- `PATCH /me`, `PUT /me/password` (frontend: nút "Đổi mật khẩu" ở tab Hồ sơ)
- `GET /users/:userId/permissions` (quyền hiệu lực + vai trò nguồn)
- `GET /roles/:roleId/users`
- `GET /permissions` có ETag → `304 Not Modified` khi gửi `If-None-Match`
