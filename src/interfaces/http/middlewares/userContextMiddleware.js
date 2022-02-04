const { v4: uuidv4 } = require('uuid');

module.exports =
  ({ cls }) =>
  (req, res, next) => {
    if (!req.request_id) {
      req.request_id = uuidv4();
    }
    cls.setRequestId(req.request_id);
    cls.setUserContext(req.user);
    cls.setModuleName(req.module);
    cls.setActionName(req.action);
    next();
  };
