const httpContext = require('express-http-context');

module.exports = () => {
  const setUserContext = (user) => httpContext.set('currentUser', user);

  const getUserContext = () => httpContext.get('currentUser');

  const setRequestId = (id) => httpContext.set('requestId', id);

  const setModuleName = (name) => httpContext.set('module', name);

  const setActionName = (name) => httpContext.set('action', name);

  return {
    setUserContext,
    getUserContext,
    setRequestId,
    setModuleName,
    setActionName,
  };
};
