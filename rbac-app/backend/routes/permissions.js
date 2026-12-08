const express = require("express");
const Permission = require("../models/Permission");
const { authenticate, requirePermission } = require("../middleware/auth");
const { fail, detail, permissionView } = require("../utils/http");

const router = express.Router();
router.use(authenticate);

// P1. GET /permissions?resource=users
// Express tự sinh ETag cho response và trả 304 Not Modified khi client gửi If-None-Match khớp (mở rộng).
router.get("/", requirePermission("permissions:read"), async (req, res) => {
  const { resource } = req.query;
  if (resource !== undefined && (typeof resource !== "string" || !/^[a-z]+$/.test(resource)))
    return fail(res, 400, "INVALID_QUERY_PARAMETER", "Tham số truy vấn không hợp lệ.", [
      detail("resource", "INVALID_VALUE", "resource không hợp lệ."),
    ]);
  const filter = resource ? { resource } : {};
  const perms = await Permission.find(filter).sort({ resource: 1, code: 1 });
  res.set("Cache-Control", "private, no-cache");
  res.json({ data: perms.map(permissionView), meta: { totalItems: perms.length } });
});

module.exports = router;
