const crypto = require('crypto');
const jwt = require('jsonwebtoken');

const getAccessTokenSecret = () => process.env.JWT_SECRET;
const getRefreshTokenSecret = () => process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET;

const getAccessTokenExpiresIn = () => process.env.JWT_ACCESS_EXPIRES_IN || '15m';
const getRefreshTokenExpiresIn = () => process.env.JWT_REFRESH_EXPIRES_IN || '7d';

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

const signAccessToken = ({ id, role }) => {
  const secret = getAccessTokenSecret();
  return jwt.sign({ id, role, type: 'access' }, secret, {
    expiresIn: getAccessTokenExpiresIn()
  });
};

const signRefreshToken = ({ id, sessionId }) => {
  const secret = getRefreshTokenSecret();
  return jwt.sign(
    { id, sessionId, type: 'refresh', rid: crypto.randomUUID() },
    secret,
    {
      expiresIn: getRefreshTokenExpiresIn()
    }
  );
};

const verifyAccessToken = (token) => {
  const secret = getAccessTokenSecret();
  return jwt.verify(token, secret);
};

const verifyRefreshToken = (token) => {
  const secret = getRefreshTokenSecret();
  return jwt.verify(token, secret);
};

const decodeToken = (token) => jwt.decode(token);

module.exports = {
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  decodeToken
};
