const { detail } = require("./http");

const PASSWORD_RE = /^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
const PHONE_RE = /^\+[1-9]\d{7,14}$/;
const EMAIL_RE = /^\S+@\S+\.\S+$/;
const ROLE_CODE_RE = /^[a-z][a-z0-9-]{2,49}$/;

// Kiểm tra một chuỗi tên (fullName / name role): bắt buộc, 2–100 ký tự sau khi trim
function checkName(field, value, label, details) {
  if (value === undefined || value === null || (typeof value === "string" && !value.trim()))
    details.push(detail(field, "REQUIRED", `${label} không được để trống.`));
  else if (typeof value !== "string") details.push(detail(field, "INVALID_TYPE", `${label} phải là chuỗi.`));
  else if (value.trim().length < 2) details.push(detail(field, "INVALID_VALUE", `${label} phải có ít nhất 2 ký tự.`));
  else if (value.trim().length > 100) details.push(detail(field, "INVALID_VALUE", `${label} tối đa 100 ký tự.`));
}

function checkEmail(value, details) {
  if (value === undefined || value === null || (typeof value === "string" && !value.trim()))
    details.push(detail("email", "REQUIRED", "Email không được để trống."));
  else if (typeof value !== "string" || !EMAIL_RE.test(value.trim()))
    details.push(detail("email", "INVALID_VALUE", "Email không đúng định dạng."));
}

// phone: không bắt buộc; null / "" = không có
function checkPhone(value, details) {
  if (value === undefined || value === null || value === "") return;
  if (typeof value !== "string" || !PHONE_RE.test(value.trim()))
    details.push(detail("phone", "INVALID_VALUE", "Số điện thoại theo định dạng E.164, ví dụ +84912345678."));
}

const normPhone = (v) => (typeof v === "string" && v.trim() ? v.trim() : null);

module.exports = { PASSWORD_RE, PHONE_RE, EMAIL_RE, ROLE_CODE_RE, checkName, checkEmail, checkPhone, normPhone };
