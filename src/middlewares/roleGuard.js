const roleGuard = (roles = []) => (req, res, next) => {
  if (!req.user || !req.user.role) {
    const err = new Error('Access denied');
    err.statusCode = 403;
    return next(err);
  }

  if (!roles.includes(req.user.role)) {
    const err = new Error('Access denied');
    err.statusCode = 403;
    return next(err);
  }

  return next();
};

module.exports = roleGuard;
