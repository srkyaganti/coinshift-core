/* eslint-disable */
const joi = require('joi');
const { includes, hasPath, path } = require('ramda');
const { pathToRegexp } = require('path-to-regexp');
const Schemas = require('./context');

module.exports = () => () => {
  const _supportedMethods = ['post', 'put', 'get', 'patch'];

  return (req, res, next) => {
    const sanitizedRoute = req.path.lastIndexOf('/') === req.path.length - 1 ? req.path.substring(0, req.path.lastIndexOf('/')) : req.path;
    const route = sanitizedRoute.replace('/api', '');
    const method = req.method.toLowerCase();
    let _schema = null;
    let extraParams = {};
    if (_supportedMethods.includes(method)) {
      const methodObj = Schemas[method];
      for (const key in methodObj) {
        if (Object.prototype.hasOwnProperty.call(methodObj, key)) {
          const element = methodObj[key];
          const regexp = pathToRegexp(key);
          const match = regexp.exec(route);
          if (match) {
            _schema = element || element;
            let matchCounter = 0;
            key.split('/').forEach((route) => {
              if (route.startsWith(':')) {
                matchCounter++;
                extraParams[route.replaceAll(':', '')] = match[matchCounter];
              }
            });
            break;
          }
        }
      }
    }
    if (includes(method, _supportedMethods) && (_schema || hasPath([method, route], Schemas))) {
      // get schema for the current route
      if (!_schema) {
        _schema = path([method, route], Schemas);
        _schema = _schema;
      }
      let validateBody;
      if (Array.isArray(req.body)) {
        validateBody = req.body;
      } else {
        validateBody = Object.assign({}, req.query, req.body, req.params, extraParams);
      }
      req.params = Object.assign(req.params, extraParams);
      req.resource = _schema;
      req.validateBody = validateBody;
      req.organisationSlug = req.headers['organisation-slug'];
    }
    req.performance = { start: performance.now() };
    next();
  };
};
