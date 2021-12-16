import cors from 'cors'
import { json, urlencoded } from 'body-parser'
import compression from 'compression'
import { Router } from 'express'
import controller from '../utils/create_controller'
import multipart from 'connect-multiparty'
import httpContext from 'express-http-context';

module.exports = ({
  config,
  containerMiddleware,
  errorHandlerMiddleware,
  validatorMiddleware
}) => {
  const router = Router()

  const apiRouter = Router()
  apiRouter
    .use(
      cors({
        origin: [config.clientEndPoint],
        methods: ['GET', 'POST', 'PUT', 'DELETE'],
        allowedHeaders: [
          'Content-Type',
          'Authorization',
        ]
      })
    )
    .use(
      urlencoded({
        extended: false
      })
    )
    .use(multipart())
    .use(json())
    .use(compression())
    .use(httpContext.middleware)
    .use(containerMiddleware)

  apiRouter.use(validatorMiddleware())
  apiRouter.use(`/api/V1/health`, controller('healthCheck', 'index'))
  apiRouter.use(`/api/V1/users`, controller('user', 'index'))
  apiRouter.use(`/api/V1/organizations`, controller('organization', 'index'))
  apiRouter.use(`/api/V1/accounts`, controller('account', 'index'))
  router.use(`/`, apiRouter)
  router.use(`/`, errorHandlerMiddleware)
  return router
}
