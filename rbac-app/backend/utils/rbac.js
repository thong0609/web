const Role = require("../models/Role");
const User = require("../models/User");

// Những quyền trong danh sách mà người gọi KHÔNG có (dùng chống leo thang đặc quyền)
const missingPermissions = (codes, myPermissions) => [...new Set(codes)].filter((c) => !myPermissions.has(c));

// user có phải super-admin active cuối cùng không (BR-04).
// Nếu truyền roleId: chỉ trả true khi roleId chính là vai trò super-admin (dùng khi gỡ vai trò).
async function isLastSuperAdmin(user, roleId) {
  const sa = await Role.findOne({ code: "super-admin" });
  if (!sa || user.status !== "active") return false;
  if (roleId !== undefined && String(roleId) !== String(sa._id)) return false;
  if (!user.roles.some((r) => String(r._id || r) === String(sa._id))) return false;
  const others = await User.countDocuments({ _id: { $ne: user._id }, status: "active", roles: sa._id });
  return others === 0;
}

module.exports = { missingPermissions, isLastSuperAdmin };
