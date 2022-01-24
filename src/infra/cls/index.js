const httpContext = require('express-http-context');

module.exports = () => {
  const setUserContext = (user) => {
    httpContext.set('currentUser', user);
  };

  const getUserContext = () => {
    httpContext.get('currentUser');
  };

  const setRequestId = (id) => {
    httpContext.set('requestId', id);
  };

  return {
    setUserContext,
    getUserContext,
    setRequestId,
  };
};
