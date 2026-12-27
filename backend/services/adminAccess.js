// Both roles manage the panel. Super Admin accounts remain protected targets.
function isFullAdmin(admin) {
  return !admin?.readOnly && ['super_admin', 'admin'].includes(admin?.role);
}
function isSuperAdmin(admin) {
  return isFullAdmin(admin) && admin.role === 'super_admin';
}
function superAdminOnly(req,res,next) {
  if (isSuperAdmin(req.admin)) return next();
  return res.status(403).json({error:'Super Admin access required'});
}
module.exports = {isFullAdmin,isSuperAdmin,superAdminOnly};
