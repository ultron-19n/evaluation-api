function allowRoles(roles) {
  return function (req, res, next) {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ status: 'error', message: 'ไม่มีสิทธิ์ใช้งานส่วนนี้', data: null });
    }
    next();
  };
}

module.exports = allowRoles;