const jwt = require('jsonwebtoken');

// Rejects any request that doesn't carry a valid login token.
const authenticate = (req, res, next) => {
    const token = req.headers.authorization?.split(' ')[1];
    try {
        req.user = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
        return res.status(401).json({ error: 'Please log in' });
    }
    next();
};

module.exports = authenticate;
