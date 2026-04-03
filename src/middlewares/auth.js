const { verifyAccessToken } = require('../utils/tokenUtils');

const auth = (req, res, next) => {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;

  if (!token) {
    const err = new Error('Authentication required');
    err.statusCode = 401;
    return next(err);
  }

  try {
    const decoded = verifyAccessToken(token);

    if (decoded.type && decoded.type !== 'access') {
      const err = new Error('Invalid token type');
      err.statusCode = 401;
      return next(err);
    }

    req.user = decoded;
    return next();
  } catch (error) {
    const err = new Error('Invalid or expired token');
    err.statusCode = 401;
    return next(err);
  }
};

module.exports = auth;
