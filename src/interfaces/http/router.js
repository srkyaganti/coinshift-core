const cors = require('cors');
const { json, urlencoded } = require('body-parser');
const compression = require('compression');
const { Router } = require('express');
const multipart = require('connect-multiparty');
const httpContext = require('express-http-context');
const swaggerUi = require('swagger-ui-express');
const controller = require('../utils/createController');
const { generateSwaggerDoc } = require('./swagger');

module.exports = ({
  config,
  containerMiddleware,
  errorHandlerMiddleware,
  validationMiddleware,
  routeContextMiddleware,
  responseHandlerMiddleware,
  logResponseHandlerMiddleware,
}) => {
  const router = Router();

  const apiRouter = Router();
  apiRouter
    .use(
      cors({
        origin: [config.clientEndPoint],
        methods: ['GET', 'POST', 'PUT', 'DELETE'],
        allowedHeaders: ['Content-Type', 'Authorization'],
      })
    )
    .use(
      urlencoded({
        extended: false,
      })
    )
    .use(multipart())
    .use(json())
    .use(compression())
    .use(httpContext.middleware)
    .use(containerMiddleware);

  apiRouter.use(routeContextMiddleware());
  apiRouter.use(logResponseHandlerMiddleware);
  apiRouter.use(validationMiddleware());
  apiRouter.use(responseHandlerMiddleware);
  apiRouter.use(`/api/V1/health`, controller('healthCheck', 'index'));
  apiRouter.use(`/api/V1/roles`, controller('rolePermission', 'index'));
  apiRouter.use(`/api/V1/users`, controller('user', 'index'));
  apiRouter.use(`/api/V1/users/organizations/roles`, controller('user', 'userRole'));
  apiRouter.use(`/api/V1/users/organizations`, controller('user', 'userOrganization'));
  apiRouter.use(`/api/V1/organizations`, controller('organization', 'index'));
  apiRouter.use(`/api/V1/users/organizations/accounts`, controller('organization', 'userAccountOrganization'));
  apiRouter.use(`/api/V1/accounts`, controller('account', 'index'));
  apiRouter.use(`/api/V1/networkFee`, controller('networkFee', 'index'));
  apiRouter.use(`/api/V1/tokens`, controller('networkToken', 'index'));
  apiRouter.use(`/api/V1/labels`, controller('labels', 'index'));
  apiRouter.use(`/api/V1/tokenBalances`, controller('tokenBalance', 'index'));
  apiRouter.use(`/api/V1/tokenPrices`, controller('tokenPrices', 'index'));
  apiRouter.use(`/api/V1/snapshot`, controller('snapshot', 'index'));
  apiRouter.use(`/api/V1/contacts`, controller('contact', 'index'));
  apiRouter.use(`/api/V1/tags`, controller('tag', 'index'));
  apiRouter.use(`/api/V1/transactions`, controller('transaction', 'index'));
  router.use(`/`, apiRouter);
  router.use(errorHandlerMiddleware);
  if (process.env.NODE_ENV && process.env.NODE_ENV !== 'production') {
    const document = generateSwaggerDoc(router);
    router.use('/docs', swaggerUi.serve, swaggerUi.setup(document));
  }
  return router;
};
