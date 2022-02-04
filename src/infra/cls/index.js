const httpContext = require('express-http-context');

module.exports = () => {
  const setUserContext = (user) => httpContext.set('currentUser', user);

  const getUserContext = () => httpContext.get('currentUser');

  const setRequestId = (id) => httpContext.set('requestId', id);

  const getRequestId = () => httpContext.get('requestId');

  const setModuleName = (name) => httpContext.set('module', name);

  const getModuleName = () => httpContext.get('module');

  const setActionName = (name) => httpContext.set('action', name);

  const getActionName = () => httpContext.get('action');

  return {
    setUserContext,
    getUserContext,
    setRequestId,
    getRequestId,
    setModuleName,
    getModuleName,
    setActionName,
    getActionName,
  };
};
