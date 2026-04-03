const crypto = require('crypto');
const User = require('../models/User');
const RefreshToken = require('../models/RefreshToken');
const {
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  decodeToken
} = require('../utils/tokenUtils');

const getUserPayload = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  isActive: user.isActive
});

const buildTokenResponse = (user, accessToken, refreshToken) => ({
  token: accessToken,
  accessToken,
  refreshToken,
  user: getUserPayload(user)
});

const getRefreshTokenExpiryDate = (refreshToken) => {
  const decoded = decodeToken(refreshToken);

  if (!decoded || !decoded.exp) {
    const fallback = new Date();
    fallback.setDate(fallback.getDate() + 7);
    return fallback;
  }

  return new Date(decoded.exp * 1000);
};

const createSessionTokens = async ({ user, sessionId, ip, userAgent }) => {
  const accessToken = signAccessToken({ id: user._id, role: user.role });
  const refreshToken = signRefreshToken({ id: user._id, sessionId });
  const expiresAt = getRefreshTokenExpiryDate(refreshToken);

  await RefreshToken.create({
    user: user._id,
    sessionId,
    tokenHash: hashToken(refreshToken),
    expiresAt,
    ip,
    userAgent
  });

  return { accessToken, refreshToken };
};

const register = async (req, res, next) => {
  try {
    const { name, email, password, role } = req.body;
    const normalizedEmail = email.toLowerCase();

    const existingUser = await User.findOne({ email: normalizedEmail }).lean();
    if (existingUser) {
      const err = new Error('Email already registered');
      err.statusCode = 400;
      return next(err);
    }

    const user = new User({
      name,
      email: normalizedEmail,
      password,
      role
    });

    await user.save();

    const sessionId = crypto.randomUUID();
    const { accessToken, refreshToken } = await createSessionTokens({
      user,
      sessionId,
      ip: req.ip,
      userAgent: req.get('user-agent') || null
    });

    return res.status(201).json({
      success: true,
      data: buildTokenResponse(user, accessToken, refreshToken),
      message: 'Registration successful'
    });
  } catch (err) {
    return next(err);
  }
};

const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const normalizedEmail = email.toLowerCase();

    const user = await User.findOne({ email: normalizedEmail }).select('+password');
    if (!user) {
      const err = new Error('Invalid credentials');
      err.statusCode = 401;
      return next(err);
    }

    if (!user.isActive) {
      const err = new Error('Account is deactivated');
      err.statusCode = 403;
      return next(err);
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      const err = new Error('Invalid credentials');
      err.statusCode = 401;
      return next(err);
    }

    const sessionId = crypto.randomUUID();
    const { accessToken, refreshToken } = await createSessionTokens({
      user,
      sessionId,
      ip: req.ip,
      userAgent: req.get('user-agent') || null
    });

    return res.status(200).json({
      success: true,
      data: buildTokenResponse(user, accessToken, refreshToken),
      message: 'Login successful'
    });
  } catch (err) {
    return next(err);
  }
};

const refreshToken = async (req, res, next) => {
  try {
    const { refreshToken: rawRefreshToken } = req.body;

    let decoded;
    try {
      decoded = verifyRefreshToken(rawRefreshToken);
    } catch (error) {
      const err = new Error('Invalid or expired refresh token');
      err.statusCode = 401;
      return next(err);
    }

    if (decoded.type && decoded.type !== 'refresh') {
      const err = new Error('Invalid token type');
      err.statusCode = 401;
      return next(err);
    }

    const existingTokenHash = hashToken(rawRefreshToken);

    const existingToken = await RefreshToken.findOne({
      tokenHash: existingTokenHash,
      revokedAt: null,
      expiresAt: { $gt: new Date() }
    });

    if (!existingToken) {
      const err = new Error('Invalid or expired refresh token');
      err.statusCode = 401;
      return next(err);
    }

    if (String(existingToken.user) !== String(decoded.id)) {
      const err = new Error('Invalid refresh token');
      err.statusCode = 401;
      return next(err);
    }

    const user = await User.findById(decoded.id);
    if (!user) {
      const err = new Error('User not found');
      err.statusCode = 404;
      return next(err);
    }

    if (!user.isActive) {
      const err = new Error('Account is deactivated');
      err.statusCode = 403;
      return next(err);
    }

    const accessToken = signAccessToken({ id: user._id, role: user.role });
    const newRefreshToken = signRefreshToken({
      id: user._id,
      sessionId: existingToken.sessionId
    });
    const newRefreshTokenHash = hashToken(newRefreshToken);
    const newRefreshTokenExpiresAt = getRefreshTokenExpiryDate(newRefreshToken);

    existingToken.revokedAt = new Date();
    existingToken.revokedReason = 'rotated';
    existingToken.replacedByTokenHash = newRefreshTokenHash;
    await existingToken.save();

    await RefreshToken.create({
      user: user._id,
      sessionId: existingToken.sessionId,
      tokenHash: newRefreshTokenHash,
      expiresAt: newRefreshTokenExpiresAt,
      ip: req.ip,
      userAgent: req.get('user-agent') || null
    });

    return res.status(200).json({
      success: true,
      data: buildTokenResponse(user, accessToken, newRefreshToken),
      message: 'Token refreshed successfully'
    });
  } catch (err) {
    return next(err);
  }
};

const logout = async (req, res, next) => {
  try {
    const { refreshToken: rawRefreshToken } = req.body;

    let decoded;
    try {
      decoded = verifyRefreshToken(rawRefreshToken);
    } catch (error) {
      if (error.name === 'TokenExpiredError') {
        decoded = decodeToken(rawRefreshToken);
      } else {
        const err = new Error('Invalid refresh token');
        err.statusCode = 401;
        return next(err);
      }
    }

    if (!decoded || (decoded.type && decoded.type !== 'refresh')) {
      const err = new Error('Invalid refresh token');
      err.statusCode = 401;
      return next(err);
    }

    const tokenHash = hashToken(rawRefreshToken);

    const existingToken = await RefreshToken.findOne({
      tokenHash,
      revokedAt: null
    });

    if (existingToken) {
      existingToken.revokedAt = new Date();
      existingToken.revokedReason = 'logout';
      await existingToken.save();
    }

    return res.status(200).json({
      success: true,
      data: null,
      message: 'Logout successful'
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  register,
  login,
  refreshToken,
  logout
};
