require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const Permission = require("./models/Permission");
const Role = require("./models/Role");
const User = require("./models/User");

const PERMISSIONS = [
  ["users:read", "Xem danh sách và chi tiết người dùng"],
  ["users:create", "Tạo người dùng"],
  ["users:update", "Sửa thông tin, khóa/mở khóa người dùng"],
  ["users:delete", "Xóa người dùng"],
  ["roles:read", "Xem vai trò và quyền của vai trò"],
  ["roles:create", "Tạo vai trò"],
  ["roles:update", "Sửa vai trò, thay bộ quyền của vai trò"],
  ["roles:delete", "Xóa vai trò"],
  ["roles:assign", "Gán / gỡ vai trò cho người dùng"],
  ["permissions:read", "Xem danh mục quyền"],
].map(([code, description]) => ({ code, resource: code.split(":")[0], action: code.split(":")[1], description }));

// Ma trận quyền mục II.1.5
const ROLES = [
  {
    code: "super-admin",
    name: "Quản trị viên tối cao",
    description: "Toàn quyền hệ thống",
    isSystem: true,
    permissions: PERMISSIONS.map((p) => p.code),
  },
  {
    code: "user-manager",
    name: "Quản lý người dùng",
    description: "Quản lý tài khoản và gán vai trò",
    isSystem: true,
    permissions: ["users:read", "users:create", "users:update", "roles:read", "roles:assign", "permissions:read"],
  },
  {
    code: "auditor",
    name: "Kiểm toán viên",
    description: "Chỉ xem người dùng, vai trò, danh mục quyền",
    isSystem: true,
    permissions: ["users:read", "roles:read", "permissions:read"],
  },
  { code: "member", name: "Thành viên", description: "Người dùng thông thường", isSystem: true, permissions: [] },
  // Vai trò tự tạo (không phải hệ thống)
  {
    code: "tro-giang",
    name: "Trợ giảng",
    description: "Hỗ trợ xem danh sách người dùng",
    isSystem: false,
    permissions: ["users:read", "roles:read"],
  },
];

// =====================================================================
// TODO (BẮT BUỘC SỬA): thay bằng dữ liệu THẬT theo mục 1.11
//  - Dòng đầu tiên: chính bạn (MSSV, họ tên chính xác), vai trò super-admin
//  - Thành viên nhóm BTL: ít nhất 1 user-manager, 1 auditor
//  - Các bạn ngồi xung quanh: member
//  - Ít nhất 1 người mang vai trò tự tạo (tro-giang)
// =====================================================================
const USERS = [
  { email: "20225000@sis.hust.edu.vn", fullName: "Nguyễn Văn Sinh Viên", phone: "+84912345678", password: "Admin@2026", roles: ["super-admin"] },
  { email: "20225001@sis.hust.edu.vn", fullName: "Trần Thị Thành Viên", phone: "+84912345679", password: "Manager@2026", roles: ["user-manager"] },
  { email: "20225002@sis.hust.edu.vn", fullName: "Lê Văn Kiểm Toán", phone: null, password: "Auditor@2026", roles: ["auditor"] },
  { email: "20225003@sis.hust.edu.vn", fullName: "Phạm Thị Bình", phone: "+84901112233", password: "Member@2026", roles: ["member"] },
  { email: "20225004@sis.hust.edu.vn", fullName: "Hoàng Văn Cường", phone: null, password: "Member@2026", roles: ["member", "tro-giang"] },
  { email: "20225005@sis.hust.edu.vn", fullName: "Đỗ Thị Dung", phone: null, password: "Member@2026", roles: ["member"] },
  { email: "20225006@sis.hust.edu.vn", fullName: "Vũ Minh Đức", phone: null, password: "Member@2026", roles: ["tro-giang"] },
];

async function main() {
  await mongoose.connect(process.env.MONGODB_URI);
  await Promise.all([Permission.deleteMany({}), Role.deleteMany({}), User.deleteMany({})]);
  await Promise.all([Permission.init(), Role.init(), User.init()]); // tạo unique index

  await Permission.insertMany(PERMISSIONS);
  const roles = await Role.insertMany(ROLES);
  const roleId = Object.fromEntries(roles.map((r) => [r.code, r._id]));

  for (const u of USERS) {
    await User.create({
      email: u.email,
      fullName: u.fullName,
      phone: u.phone ?? null,
      passwordHash: await bcrypt.hash(u.password, 10),
      roles: u.roles.map((code) => roleId[code]),
    });
  }
  console.log(`Đã tạo ${PERMISSIONS.length} quyền, ${roles.length} vai trò, ${USERS.length} người dùng.`);
  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error("Seed lỗi:", err.message);
  await mongoose.disconnect();
  process.exit(1);
});
