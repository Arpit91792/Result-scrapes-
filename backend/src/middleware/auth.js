const jwt = require('jsonwebtoken');
const User = require('../models/User');

const authenticate = async (req, res, next) => {
      try {
            const authHeader = req.headers.authorization;
            let token = null;

            if (authHeader && authHeader.startsWith('Bearer ')) {
                  token = authHeader.split(' ')[1];
            } else if (req.query && req.query.token) {
                  token = req.query.token;
            }

            if (!token) {
                  return res.status(401).json({ error: 'Authentication required' });
            }

            const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback_secret');

            const user = await User.findById(decoded.userId).select('-passwordHash');
            if (!user || !user.isActive) {
                  return res.status(401).json({ error: 'User not found or inactive' });
            }

            req.user = user;
            next();
      } catch (err) {
            if (err.name === 'JsonWebTokenError') {
                  return res.status(401).json({ error: 'Invalid token' });
            }
            if (err.name === 'TokenExpiredError') {
                  return res.status(401).json({ error: 'Token expired' });
            }
            next(err);
      }
};

const authorize = (...roles) => (req, res, next) => {
      if (!roles.includes(req.user.role)) {
            return res.status(403).json({ error: 'Insufficient permissions' });
      }
      next();
};

module.exports = { authenticate, authorize };
