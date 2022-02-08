const httpContext = require('express-http-context');

module.exports = () => {
  const setUserContext = (user) => httpContext.set('currentUser', user);

  const getUserContext = () => httpContext.get('currentUser');

  const setRequestId = (id) => httpContext.set('requestId', id);

  const getRequestId = () => httpContext.get('requestId');

  const setResourceContext = (resource) => httpContext.set('resource', resource);

  const getResourceContext = () => httpContext.get('resource');

  return {
    setUserContext,
    getUserContext,
    setRequestId,
    getRequestId,
    setResourceContext,
    getResourceContext,
  };
};
