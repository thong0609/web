const express = require("express");
const Role = require("../models/Role");
const User = require("../models/User");
const Permission = require("../models/Permission");
const { authenticate, requirePermission } = require("../middleware/auth");
const { missingPermissions } = require("../utils/rbac");
const {
  fail,
  detail,
  notAllowedFields,
  isObjectId,
  parsePaging,
  parseSort,
  escapeRegex,
  pageMeta,
  roleView,
  userView,
  permissionView,
} = require("../utils/http");
const { ROLE_CODE_RE, checkName } = require("../utils/validate");

const router = express.Router();
router.use(authenticate);

const invalid = (res, details) => fail(res, 400, "VALIDATION_ERROR", "Dữ liệu đầu vào không hợp lệ.", details);

// Số người dùng (chưa bị xóa) đang mang role
const countUsers = (roleId) => User.countDocuments({ roles: roleId, status: { $ne: "deleted" } });

// Kiểm tra mảng mã quyền: đúng kiểu và tồn tại trong danh mục
async function checkPermissionList(perms) {
  if (!Array.isArray(perms) || !perms.every((p) => typeof p === "string"))
    return { status: 400, code: "VALIDATION_ERROR", details: [detail("permissions", "INVALID_TYPE", "permissions phải là mảng mã quyền.")] };
  const known = new Set((await Permission.find({ code: { $in: perms } })).map((p) => p.code));
  const unknown = [...new Set(perms.filter((p) => !known.has(p)))];
  if (unknown.length)
    return {
      status: 400,
      code: "PERMISSION_NOT_FOUND",
      details: unknown.map((p) => detail("permissions", "NOT_FOUND", `Quyền '${p}' không tồn tại.`)),
    };
  return null;
}
const sendCheck = (res, c) =>
  fail(res, c.status, c.code, c.code === "PERMISSION_NOT_FOUND" ? "Danh sách quyền chứa mã không tồn tại." : "Dữ liệu đầu vào không hợp lệ.", c.details);

function checkDescription(value, details) {
  if (value !== undefined && value !== null && typeof value !== "string")
    details.push(detail("description", "INVALID_TYPE", "description phải là chuỗi."));
  else if (typeof value === "string" && value.length > 500)
    details.push(detail("description", "INVALID_VALUE", "Mô tả tối đa 500 ký tự."));
}
const normDescription = (v) => (typeof v === "string" && v.trim() ? v.trim() : null);

async function loadRole(req, res, next) {
  const { roleId } = req.params;
  const role = isObjectId(roleId) ? await Role.findById(roleId) : null;
  if (!role) return fail(res, 404, "ROLE_NOT_FOUND", "Không tìm thấy vai trò.");
  req.role = role;
  next();
}

const sendRole = async (res, role, status = 200) => res.status(status).json(roleView(role, await countUsers(role._id)));

// R1. GET /roles
router.get("/", requirePermission("roles:read"), async (req, res) => {
  const q = req.query;
  const details = [];
  const { page, limit } = parsePaging(q, details);
  const sort = parseSort(q.sort === undefined ? "name" : q.sort, ["name", "code", "createdAt"], details);
  if (q.q !== undefined && (typeof q.q !== "string" || !q.q.trim()))
    details.push(detail("q", "INVALID_VALUE", "Từ khóa tìm kiếm không hợp lệ."));
  if (details.length) return fail(res, 400, "INVALID_QUERY_PARAMETER", "Tham số truy vấn không hợp lệ.", details);

  const filter = {};
  if (q.q) {
    const re = { $regex: escapeRegex(q.q.trim()), $options: "i" };
    filter.$or = [{ name: re }, { code: re }];
  }
  const [roles, totalItems] = await Promise.all([
    Role.find(filter).sort({ ...sort, _id: 1 }).skip((page - 1) * limit).limit(limit),
    Role.countDocuments(filter),
  ]);
  const counts = await Promise.all(roles.map((r) => countUsers(r._id)));
  res.json({ data: roles.map((r, i) => roleView(r, counts[i])), meta: pageMeta(page, limit, totalItems) });
});

// R2. POST /roles
router.post("/", requirePermission("roles:create"), async (req, res) => {
  const body = req.body || {};
  const details = notAllowedFields(body, ["code", "name", "description", "permissions"]);
  if (!body.code || typeof body.code !== "string") details.push(detail("code", "REQUIRED", "Mã vai trò không được để trống."));
  else if (!ROLE_CODE_RE.test(body.code.trim()))
    details.push(detail("code", "INVALID_VALUE", "Mã vai trò: chữ thường, số, gạch nối; 3–50 ký tự; bắt đầu bằng chữ."));
  checkName("name", body.name, "Tên vai trò", details);
  checkDescription(body.description, details);
  if (details.length) return invalid(res, details);

  const permissions = [...new Set(body.permissions === undefined ? [] : body.permissions)];
  if (body.permissions !== undefined) {
    const c = await checkPermissionList(body.permissions);
    if (c) return sendCheck(res, c);
  }
  const missing = missingPermissions(permissions, req.permissions);
  if (missing.length)
    return fail(res, 403, "PRIVILEGE_ESCALATION", `Không thể cấp cho vai trò quyền bạn không có: ${missing.join(", ")}.`);

  const code = body.code.trim();
  if (await Role.exists({ code })) return fail(res, 409, "ROLE_CODE_EXISTS", "Mã vai trò đã tồn tại.");

  const role = await Role.create({
    code,
    name: body.name.trim(),
    description: normDescription(body.description),
    permissions,
  });
  res.location(`${req.baseUrl}/${role._id}`);
  await sendRole(res, role, 201);
});

// R3. GET /roles/:roleId
router.get("/:roleId", requirePermission("roles:read"), loadRole, async (req, res) => sendRole(res, req.role));

// R4. PATCH /roles/:roleId – chỉ name, description
router.patch("/:roleId", requirePermission("roles:update"), loadRole, async (req, res) => {
  const body = req.body || {};
  const details = notAllowedFields(body, ["name", "description"]);
  if ("name" in body) checkName("name", body.name, "Tên vai trò", details);
  if ("description" in body) checkDescription(body.description, details);
  if (details.length) return invalid(res, details);

  if ("name" in body) req.role.name = body.name.trim();
  if ("description" in body) req.role.description = normDescription(body.description);
  await req.role.save();
  await sendRole(res, req.role);
});

// R5. DELETE /roles/:roleId
router.delete("/:roleId", requirePermission("roles:delete"), loadRole, async (req, res) => {
  if (req.role.isSystem) return fail(res, 409, "SYSTEM_ROLE_PROTECTED", "Không thể xóa vai trò hệ thống.");
  const n = await countUsers(req.role._id);
  if (n > 0) return fail(res, 409, "ROLE_IN_USE", `Vai trò đang được gán cho ${n} người dùng, không thể xóa.`);
  await req.role.deleteOne();
  // Dọn tham chiếu còn sót ở các tài khoản đã xóa mềm
  await User.updateMany({ roles: req.role._id }, { $pull: { roles: req.role._id } });
  res.status(204).end();
});

// RP1. GET /roles/:roleId/permissions
router.get("/:roleId/permissions", requirePermission("roles:read"), loadRole, async (req, res) => {
  const perms = await Permission.find({ code: { $in: req.role.permissions } }).sort({ resource: 1, code: 1 });
  res.json({ data: perms.map(permissionView), meta: { totalItems: perms.length } });
});

// RP2. PUT /roles/:roleId/permissions – thay toàn bộ bộ quyền
router.put("/:roleId/permissions", requirePermission("roles:update"), loadRole, async (req, res) => {
  const body = req.body || {};
  const details = notAllowedFields(body, ["permissions"]);
  if (body.permissions === undefined) details.push(detail("permissions", "REQUIRED", "Thiếu permissions."));
  if (details.length) return invalid(res, details);
  const c = await checkPermissionList(body.permissions);
  if (c) return sendCheck(res, c);

  if (req.role.isSystem) return fail(res, 409, "SYSTEM_ROLE_PROTECTED", "Không thể đổi bộ quyền của vai trò hệ thống.");

  // Chống leo thang trên phần thay đổi: quyền thêm vào và quyền bị bớt đi đều phải là quyền mình có
  const next = [...new Set(body.permissions)];
  const added = next.filter((p) => !req.role.permissions.includes(p));
  const removed = req.role.permissions.filter((p) => !next.includes(p));
  const missing = missingPermissions([...added, ...removed], req.permissions);
  if (missing.length)
    return fail(res, 403, "PRIVILEGE_ESCALATION", `Không thể thêm/bớt quyền bạn không có: ${missing.join(", ")}.`);

  req.role.permissions = next;
  await req.role.save();
  await sendRole(res, req.role);
});

// Mở rộng: GET /roles/:roleId/users – người dùng đang mang vai trò
router.get("/:roleId/users", requirePermission("roles:read", "users:read"), loadRole, async (req, res) => {
  const details = [];
  const { page, limit } = parsePaging(req.query, details);
  if (details.length) return fail(res, 400, "INVALID_QUERY_PARAMETER", "Tham số truy vấn không hợp lệ.", details);
  const filter = { roles: req.role._id, status: { $ne: "deleted" } };
  const [items, totalItems] = await Promise.all([
    User.find(filter).sort({ fullName: 1, _id: 1 }).skip((page - 1) * limit).limit(limit).populate("roles"),
    User.countDocuments(filter),
  ]);
  res.json({ data: items.map(userView), meta: pageMeta(page, limit, totalItems) });
});

module.exports = router;
