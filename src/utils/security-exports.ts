/**
 * تصدير مركزي لجميع الدوال الأمنية
 * Central export for all security functions
 */

// تصدير checkUserPermission من المكان الصحيح
export { checkUserPermission } from './securityUtils';

// تصدير باقي الدوال الأمنية
export { default as securityUtils } from './securityUtils';
export { default as secureApi } from './secureApi';
export { default as secureStorage } from './secureStorage';

// تصدير مباشر للدوال المهمة
import { checkUserPermission as checkPermission } from './securityUtils';

// تصدير بديل للتوافق
export const checkUserPermissions = checkPermission;
export const verifyUserPermission = checkPermission;

export default {
  checkUserPermission: checkPermission,
  checkUserPermissions: checkPermission,
  verifyUserPermission: checkPermission
};
