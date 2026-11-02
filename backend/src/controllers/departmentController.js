import Department from '../models/Department.js';
import { generateUniqueDepartmentCode, normalizeDepartmentCode, auditDepartmentCodes } from '../utils/departmentHelper.js';

/**
 * Get all departments
 * GET /api/departments
 */
export const getDepartments = async (req, res, next) => {
  try {
    const departments = await Department.find({}).sort({ name: 1 }).lean();
    return res.status(200).json({
      success: true,
      count: departments.length,
      data: departments
    });
  } catch (error) {
    console.error('[getDepartments Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve departments.'
    });
  }
};

/**
 * Get department by ID
 * GET /api/departments/:id
 */
export const getDepartmentById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const dept = await Department.findOne({
      $or: [{ _id: id.match(/^[0-9a-fA-F]{24}$/) ? id : null }, { departmentId: id }]
    }).lean();

    if (!dept) {
      return res.status(404).json({
        success: false,
        message: 'Department not found.'
      });
    }

    return res.status(200).json({
      success: true,
      data: dept
    });
  } catch (error) {
    console.error('[getDepartmentById Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve department.'
    });
  }
};

/**
 * Create a department (Admin action)
 * POST /api/departments
 */
export const createDepartment = async (req, res, next) => {
  try {
    const { name, code, head, email, phone, description, officeLocation, categories } = req.body;

    if (!name || !email) {
      return res.status(400).json({
        success: false,
        message: 'Department name and contact email are required.'
      });
    }

    const trimmedName = name.trim();
    const normalizedEmail = email.toLowerCase().trim();

    // 1. Resolve and normalize department code
    let deptCode;
    if (code && typeof code === 'string' && code.trim()) {
      deptCode = normalizeDepartmentCode(code);
      // Validate uniqueness of user-provided code
      const existingCode = await Department.findOne({ code: deptCode });
      if (existingCode) {
        return res.status(409).json({
          success: false,
          message: `Department code '${deptCode}' already exists. Please choose a unique code.`
        });
      }
    } else {
      // Auto-generate guaranteed unique department code
      deptCode = await generateUniqueDepartmentCode(trimmedName);
    }

    // 2. Validate uniqueness of department name
    const existingName = await Department.findOne({ name: trimmedName });
    if (existingName) {
      return res.status(409).json({
        success: false,
        message: `A department with the name '${trimmedName}' already exists.`
      });
    }

    // 3. Validate uniqueness of department email
    const existingEmail = await Department.findOne({ email: normalizedEmail });
    if (existingEmail) {
      return res.status(409).json({
        success: false,
        message: `A department with the contact email '${normalizedEmail}' already exists.`
      });
    }

    const deptId = `DEPT-${Date.now().toString().slice(-4)}`;

    const newDepartment = await Department.create({
      departmentId: deptId,
      name: trimmedName,
      code: deptCode,
      email: normalizedEmail,
      phone: (phone || '').trim(),
      head: (head || 'Department Head').trim(),
      description: description || '',
      officeLocation: officeLocation || 'Municipal Administrative Complex',
      role: 'department',
      status: 'Active',
      categories: categories || ['General Civic Issues']
    });

    return res.status(201).json({
      success: true,
      message: 'Department created successfully!',
      data: newDepartment
    });
  } catch (error) {
    console.error('[createDepartment Error]:', error);
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: `Conflict: A department with this identifier (${Object.keys(error.keyValue || {})[0] || 'code'}) already exists.`
      });
    }
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to create department.'
    });
  }
};

/**
 * Update department
 * PUT /api/departments/:id
 */
export const updateDepartment = async (req, res, next) => {
  try {
    const { id } = req.params;
    const updates = { ...req.body };
    const isObjectId = id.match(/^[0-9a-fA-F]{24}$/);

    const targetDept = await Department.findOne({
      $or: [{ _id: isObjectId ? id : null }, { departmentId: id }]
    });

    if (!targetDept) {
      return res.status(404).json({
        success: false,
        message: 'Department not found.'
      });
    }

    // If updating code, validate normalization and uniqueness
    if (updates.code) {
      updates.code = normalizeDepartmentCode(updates.code);
      const duplicateCode = await Department.findOne({
        code: updates.code,
        _id: { $ne: targetDept._id }
      });
      if (duplicateCode) {
        return res.status(409).json({
          success: false,
          message: `Department code '${updates.code}' is already in use by another department.`
        });
      }
    }

    // If updating name, validate uniqueness
    if (updates.name) {
      updates.name = updates.name.trim();
      const duplicateName = await Department.findOne({
        name: updates.name,
        _id: { $ne: targetDept._id }
      });
      if (duplicateName) {
        return res.status(409).json({
          success: false,
          message: `Department name '${updates.name}' is already in use by another department.`
        });
      }
    }

    // If updating email, validate uniqueness
    if (updates.email) {
      updates.email = updates.email.toLowerCase().trim();
      const duplicateEmail = await Department.findOne({
        email: updates.email,
        _id: { $ne: targetDept._id }
      });
      if (duplicateEmail) {
        return res.status(409).json({
          success: false,
          message: `Department email '${updates.email}' is already in use by another department.`
        });
      }
    }

    const dept = await Department.findByIdAndUpdate(
      targetDept._id,
      { $set: updates },
      { new: true, runValidators: true }
    );

    return res.status(200).json({
      success: true,
      message: 'Department updated successfully',
      data: dept
    });
  } catch (error) {
    console.error('[updateDepartment Error]:', error);
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'Conflict: Duplicate department value provided.'
      });
    }
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to update department.'
    });
  }
};

/**
 * Audit departments for duplicate codes (Admin action)
 * GET /api/departments/audit
 */
export const auditDepartments = async (req, res, next) => {
  try {
    const report = await auditDepartmentCodes();
    return res.status(200).json({
      success: true,
      data: report
    });
  } catch (error) {
    console.error('[auditDepartments Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to audit departments.'
    });
  }
};
