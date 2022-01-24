const { v4: uuidv4 } = require('uuid');
const httpContext = require('express-http-context');

module.exports = () => (req, res, next) => {
  if (!req.request_id) {
    req.request_id = uuidv4();
  }
  httpContext.set('currentUser', req.user);
  next();
};
