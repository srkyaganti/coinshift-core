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
        origin: '*',
        methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
        allowedHeaders: ['Content-Type', 'Authorization', 'organisation-slug'],
      })
    )
    .use(urlencoded({ extended: false }))
    .use(multipart())
    .use(json({ limit: '5mb' }))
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
  apiRouter.use(`/api/V1/users/organisations/roles`, controller('user', 'userRole'));
  apiRouter.use(`/api/V1/users/organisations`, controller('user', 'userOrganisation'));
  apiRouter.use(`/api/V1/organisations`, controller('organisation', 'index'));
  apiRouter.use(`/api/V1/users/organisations/accounts`, controller('organisation', 'userAccountOrganisation'));
  apiRouter.use(`/api/V1/accounts`, controller('account', 'index'));
  apiRouter.use(`/api/V1/networkFee`, controller('networkFee', 'index'));
  apiRouter.use(`/api/V1/tokens`, controller('networkToken', 'index'));
  apiRouter.use(`/api/V1/snapshot`, controller('snapshot', 'index'));
  apiRouter.use(`/api/V1/contacts`, controller('contact', 'index'));
  apiRouter.use(`/api/V1/tags`, controller('tag', 'index'));
  apiRouter.use(`/api/V1/referral`, controller('referral', 'index'));
  apiRouter.use(`/api/V1/transactions`, controller('transaction', 'index'));
  apiRouter.use(`/api/V1/notifications`, controller('notification', 'notifications'));
  apiRouter.use(`/api/V1/notification/logs`, controller('notification', 'notificationLogs'));
  apiRouter.use(`/api/V1/whitelist`, controller('whitelist', 'index'));
  apiRouter.use(`/api/V1/organisationAccount`, controller('organisation', 'organisationAccount'));
  apiRouter.use(`/api/V1/stats`, controller('stats', 'index'));
  apiRouter.use(`/api/V1/migration`, controller('migration', 'index'));
  router.use(`/`, apiRouter);
  router.use(errorHandlerMiddleware);
  process.env.NODE_ENV && process.env.NODE_ENV !== 'production' && router.use('/docs', swaggerUi.serve, swaggerUi.setup(generateSwaggerDoc(router)));
  return router;
};
