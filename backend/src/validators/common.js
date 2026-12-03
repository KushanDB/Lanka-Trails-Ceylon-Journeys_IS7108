// Small reusable checks. Each validator collects ALL problems in a list
// and then throws one VALIDATION_ERROR, so the frontend can show every
// field error at once:
//   { success:false, error:{ code:'VALIDATION_ERROR', message:'...',
//                            details:[ {field:'email', message:'...'} ] } }

const AppError = require('../utils/AppError');

function createErrors() {
  const list = [];
  return {
    add(field, message) { list.push({ field, message }); },
    throwIfAny() {
      if (list.length > 0) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Some of the information you sent is not valid.', list);
      }
    },
  };
}

function isNonEmptyString(value, maxLength) {
  return typeof value === 'string' && value.trim().length > 0 && value.trim().length <= maxLength;
}

// Accepts 3 or "3" (from JSON or a query string); returns a number or null.
function toPositiveInt(value) {
  if (typeof value === 'number' && Number.isInteger(value) && value > 0) return value;
  if (typeof value === 'string' && /^[1-9]\d{0,8}$/.test(value)) return Number(value);
  return null;
}

// Route parameter :id -> number, or a 404 straight away for "abc".
function parseId(value, notFoundCode = 'NOT_FOUND') {
  const id = toPositiveInt(value);
  if (id === null) throw new AppError(404, notFoundCode, 'The requested record was not found.');
  return id;
}

// Today's date on this server as 'YYYY-MM-DD' (local time).
function todayString() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// Real calendar date in 'YYYY-MM-DD' format (rejects 2027-02-30).
function isValidDateString(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

function isBooleanLike(value) {
  return value === true || value === false;
}

// "true"/"1" -> true (for query strings such as ?includeInactive=true)
function queryFlag(value) {
  return value === 'true' || value === '1';
}

// Optional trimmed text: undefined/null/'' -> null
function optionalText(value) {
  if (value === undefined || value === null) return null;
  const text = String(value).trim();
  return text === '' ? null : text;
}

module.exports = {
  createErrors,
  isNonEmptyString,
  toPositiveInt,
  parseId,
  todayString,
  isValidDateString,
  isBooleanLike,
  queryFlag,
  optionalText,
};
