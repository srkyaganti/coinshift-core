const { v4: uuidv4 } = require('uuid');
const requestIp = require('request-ip');

module.exports =
  ({ cls }) =>
  (req, res, next) => {
    if (!req.request_id) {
      req.request_id = uuidv4();
    }
    cls.setRequestId(req.request_id);
    cls.setUserContext(req.user);
    cls.setResourceContext(req.resource);
    cls.setPagination(req.query.pageNo, req.query.pageSize);
    cls.setRequestBody(req.body);
    cls.setRequestQuery(req.query);
    cls.setRequestParams(req.params);
    cls.setRequestIp(requestIp.getClientIp(req));
    next();
  };
