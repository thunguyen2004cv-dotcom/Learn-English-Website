const AuditLog = require('../models/AuditLog');

const logAudit = async ({ actor, action, targetType = '', targetName = '', details = '' }) => {
  try {
    await AuditLog.create({
      actor: actor?._id || null,
      actorName: actor?.fullName || 'Hệ thống',
      actorRole: actor?.role || 'system',
      action,
      targetType,
      targetName,
      details,
    });
  } catch (err) {
    console.warn('[AuditLog Warning]:', err.message);
  }
};

module.exports = { logAudit };
