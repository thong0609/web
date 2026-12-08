require("dotenv").config({ path: require("path").join(__dirname, ".env") });
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const { fail, detail, isPlainObject } = require("./utils/http");

if (!process.env.JWT_SECRET) {
  console.error("Thiếu biến môi trường JWT_SECRET (xem .env.example).");
  process.exit(1);
}

const app = express();
app.disable("x-powered-by");

// CORS: chỉ cho phép các origin trong danh sách trắng (KHÔNG dùng cors() mở cho mọi origin)
const allowed = (process.env.CORS_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
app.use(
  cors({
    origin: (origin, cb) => cb(null, !origin || allowed.includes(origin)),
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    allowedHeaders: ["Authorization", "Content-Type"],
    exposedHeaders: ["Location", "ETag"],
  })
);
app.use(express.json({ limit: "100kb" }));

// Body JSON (nếu có) phải là object, không nhận mảng/chuỗi/số ở cấp ngoài cùng
app.use((req, res, next) => {
  if (req.body !== undefined && !isPlainObject(req.body))
    return fail(res, 400, "VALIDATION_ERROR", "Body phải là một đối tượng JSON.", [
      detail("body", "INVALID_TYPE", "Body phải là một đối tượng JSON."),
    ]);
  next();
});

// Routes
app.use(express.static(require("path").join(__dirname, "../frontend")));
let databaseConnection;
function connectDatabase() {
  if (mongoose.connection.readyState === 1) return Promise.resolve();
  if (!databaseConnection) {
    databaseConnection = mongoose.connect(process.env.MONGODB_URI, {
      serverSelectionTimeoutMS: 10000,
    }).catch((err) => {
      databaseConnection = undefined;
      throw err;
    });
  }
  return databaseConnection;
}

app.use("/api", async (req, res, next) => {
  try {
    await connectDatabase();
    next();
  } catch (err) {
    next(err);
  }
});
app.use("/api/v1", require("./routes/auth")); // /auth/tokens, /me
app.use("/api/v1/users", require("./routes/users"));
app.use("/api/v1/roles", require("./routes/roles"));
app.use("/api/v1/permissions", require("./routes/permissions"));

// 404 cho endpoint không tồn tại
app.use((req, res) => fail(res, 404, "ENDPOINT_NOT_FOUND", `Không có endpoint ${req.method} ${req.path}.`));

// Error handler chung
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") return fail(res, 400, "MALFORMED_JSON", "Body không phải JSON hợp lệ.");
  if (err.type === "entity.too.large") return fail(res, 400, "VALIDATION_ERROR", "Body quá lớn (tối đa 100kb).");
  if (err.name === "ValidationError") {
    const details = Object.values(err.errors).map((e) =>
      detail(e.path, e.kind === "required" ? "REQUIRED" : "INVALID_VALUE", e.message)
    );
    return fail(res, 400, "VALIDATION_ERROR", "Dữ liệu đầu vào không hợp lệ.", details);
  }
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || err.keyValue || {})[0];
    if (field === "email") return fail(res, 409, "EMAIL_ALREADY_EXISTS", "Email đã được sử dụng.");
    if (field === "code") return fail(res, 409, "ROLE_CODE_EXISTS", "Mã vai trò đã tồn tại.");
    return fail(res, 409, "CONFLICT", "Dữ liệu bị trùng.");
  }
  if (err.name === "CastError") return fail(res, 400, "VALIDATION_ERROR", "Dữ liệu đầu vào không hợp lệ.");
  console.error(err); // chi tiết chỉ ghi log phía server
  fail(res, 500, "INTERNAL_ERROR", "Đã có lỗi phía server. Vui lòng thử lại sau.");
});

const PORT = Number(process.env.PORT || 3001);

async function start() {
  try {
    await connectDatabase();
    console.log("Connected to MongoDB");
    app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
  } catch (err) {
    console.error("MongoDB Error:", err.message);
    process.exit(1);
  }
}

if (require.main === module) start();

module.exports = app;
