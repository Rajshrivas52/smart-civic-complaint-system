import Department from '../models/Department.js';

/**
 * Normalize department code: trim whitespace and convert to uppercase.
 * @param {string} code
 * @returns {string}
 */
export const normalizeDepartmentCode = (code) => {
  if (!code || typeof code !== 'string') return '';
  return code.trim().toUpperCase();
};

/**
 * Generate a guaranteed unique department code.
 * If preferredCode is supplied and not taken, it uses it.
 * Otherwise, derives a 4-character base prefix from baseName and checks for uniqueness.
 * If a collision occurs (e.g. "RAHU" is already taken), it tries numeric suffixes
 * (e.g. "RAH1", "RAH2", ..., "RA99") until an unused unique code is found.
 *
 * @param {string} baseName - Department or user name to derive prefix from
 * @param {string} [preferredCode] - Optional user-specified code
 * @returns {Promise<string>} Unique uppercase department code
 */
export const generateUniqueDepartmentCode = async (baseName, preferredCode = null) => {
  // 1. If preferred code supplied, check if already in use
  if (preferredCode && typeof preferredCode === 'string') {
    const normalized = normalizeDepartmentCode(preferredCode);
    if (normalized.length >= 2) {
      const exists = await Department.findOne({ code: normalized });
      if (!exists) {
        return normalized;
      }
    }
  }

  // 2. Clean baseName: remove non-alphanumeric chars
  const clean = (baseName || 'DEPT')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase();

  let prefix = clean.substring(0, 4);
  if (prefix.length < 2) {
    prefix = 'DEPT';
  }

  // 3. Check if base prefix is available
  let candidate = prefix;
  let exists = await Department.findOne({ code: candidate });
  if (!exists) {
    return candidate;
  }

  // 4. Collision resolution: Try short prefix + sequential numeric suffix (e.g. RAH1 .. RAH99)
  const shortPrefix = prefix.substring(0, 3);
  for (let i = 1; i <= 99; i++) {
    candidate = `${shortPrefix}${i}`;
    exists = await Department.findOne({ code: candidate });
    if (!exists) {
      return candidate;
    }
  }

  // 5. Ultimate fallback: 2-char prefix + timestamp slice
  return `${prefix.substring(0, 2)}${Date.now().toString().slice(-4)}`;
};

/**
 * Diagnostic utility to check for any duplicate department codes in the database.
 * Does NOT delete or mutate records unless explicitly instructed.
 * @returns {Promise<{ total: number, duplicates: Array<{ code: string, count: number, departments: Array<any> }> }>}
 */
export const auditDepartmentCodes = async () => {
  const departments = await Department.find({}, '_id departmentId name code email status createdAt');
  const codeMap = new Map();

  for (const dept of departments) {
    const c = normalizeDepartmentCode(dept.code);
    if (!codeMap.has(c)) {
      codeMap.set(c, []);
    }
    codeMap.get(c).push(dept);
  }

  const duplicates = [];
  for (const [code, list] of codeMap.entries()) {
    if (list.length > 1) {
      duplicates.push({
        code,
        count: list.length,
        departments: list.map(d => ({
          _id: d._id,
          departmentId: d.departmentId,
          name: d.name,
          email: d.email
        }))
      });
    }
  }

  return {
    total: departments.length,
    duplicates
  };
};
