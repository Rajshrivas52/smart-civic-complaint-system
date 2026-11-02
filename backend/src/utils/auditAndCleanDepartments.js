import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import Department from '../models/Department.js';
import { normalizeDepartmentCode, generateUniqueDepartmentCode } from './departmentHelper.js';

/**
 * Diagnostic and safe remediation script for the departments collection.
 * 
 * Safe Cleanup Strategy (preserves all data and foreign key relationships):
 * 1. Read-only by default: displays all existing departments and identifies code conflicts.
 * 2. If '--fix' argument is passed:
 *    - For any duplicate code group, the earliest created record keeps the original code.
 *    - Newer conflicting records have their 'code' updated to a guaranteed unique alternative (e.g. RAH1).
 *    - NO documents are deleted.
 *    - The '_id' is never changed, so all complaints referencing department._id remain 100% intact.
 */
const runAudit = async () => {
  const shouldFix = process.argv.includes('--fix');

  console.log('====================================================');
  console.log(' Smart Civic - Department Code Audit & Safe Remediation');
  console.log(` Mode: ${shouldFix ? 'REMEDIATION (--fix)' : 'READ-ONLY AUDIT'}`);
  console.log('====================================================\n');

  await connectDB();

  try {
    const departments = await Department.find({}).sort({ createdAt: 1 });
    console.log(`Total departments in collection: ${departments.length}\n`);

    const codeGroups = new Map();

    departments.forEach((dept, index) => {
      const code = normalizeDepartmentCode(dept.code) || 'NO_CODE';
      if (!codeGroups.has(code)) {
        codeGroups.set(code, []);
      }
      codeGroups.get(code).push(dept);

      console.log(`[${index + 1}] ID: ${dept.departmentId || dept._id} | Code: "${dept.code}" | Name: "${dept.name}" | Email: ${dept.email}`);
    });

    console.log('\n--- Duplicate Code Analysis ---');
    let hasDuplicates = false;

    for (const [code, list] of codeGroups.entries()) {
      if (list.length > 1) {
        hasDuplicates = true;
        console.warn(`\n[WARNING] Duplicate code found: "${code}" (${list.length} documents):`);
        list.forEach((d, idx) => {
          console.warn(`  ${idx === 0 ? '[KEEP AS-IS]' : '[NEEDS NEW CODE]'} _id: ${d._id} | name: "${d.name}" | email: ${d.email} | createdAt: ${d.createdAt}`);
        });

        if (shouldFix) {
          console.log(`  -> Remediating duplicates for code "${code}"...`);
          // Skip first (oldest) record, update subsequent ones
          for (let i = 1; i < list.length; i++) {
            const conflictingDept = list[i];
            const newCode = await generateUniqueDepartmentCode(conflictingDept.name);
            conflictingDept.code = newCode;
            await conflictingDept.save({ validateBeforeSave: false });
            console.log(`  -> Successfully updated _id ${conflictingDept._id} ("${conflictingDept.name}") code from "${code}" to "${newCode}".`);
          }
        }
      }
    }

    if (!hasDuplicates) {
      console.log('\n[SUCCESS] No duplicate department codes found. Every department has a unique code!');
    } else if (!shouldFix) {
      console.log('\n[ACTION REQUIRED] Run `node src/utils/auditAndCleanDepartments.js --fix` to safely assign unique codes to newer conflicting records without deleting any data.');
    } else {
      console.log('\n[SUCCESS] All duplicate codes have been safely resolved and normalized.');
    }

  } catch (error) {
    console.error('[Audit Error]:', error);
  } finally {
    await mongoose.connection.close();
    process.exit(0);
  }
};

runAudit();
