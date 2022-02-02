module.exports =
  ({ constants: { routeTag } }) =>
  (req, res, next) => {
    req.tag = routeTag[req.path]?.resource;
    next();
  };
