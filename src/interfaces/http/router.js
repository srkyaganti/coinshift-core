const cors = require('cors');
const { json, urlencoded } = require('body-parser');
const compression = require('compression');
const { Router } = require('express');
const multipart = require('connect-multiparty');
const httpContext = require('express-http-context');
const controller = require('../utils/createController');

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
        allowedHeaders: ['Content-Type', 'Authorization', 'organisation-slug', 'x-api-key'],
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
  apiRouter.use(`/api/V1/reporting/portfolio-history`, controller('portfolioHistory', 'index'));
  apiRouter.use(`/api/v1/postcard/onboarding/bot-authorization`, controller('postcardProxy', 'onbaording'));
  apiRouter.use(`/api/v1/postcard/channel`, controller('postcardProxy', 'channels'));
  apiRouter.use(`/api/V1/enrichment`, controller('enrichment', 'index'));
  router.use(`/`, apiRouter);
  router.use(errorHandlerMiddleware);
  return router;
};
