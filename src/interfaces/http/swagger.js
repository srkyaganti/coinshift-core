const { contains, isNil } = require('ramda');

const schemas = require('src/interfaces/http/middlewares/context');

const _formInnerObj = (obj) => {
  const properties = {};
  for (const innerParam of obj) {
    properties[innerParam.key] = {
      type: innerParam.schema.type,
    };
    if (innerParam.schema.type === 'array') {
      properties[innerParam.key].items = {
        type: innerParam.schema.$_terms.items[0].type,
      };
    }
  }
  return properties;
};

const _generatePostPutParamObj = (param) => {
  const parametersObj = {
    [param.key]: {
      type: param.schema.type,
    },
  };
  if (param.schema.type === 'object') {
    const properties = _formInnerObj(param.schema.$_terms.keys);
    parametersObj[param.key] = { properties };
  }
  if (param.schema.type === 'array') {
    parametersObj[param.key].items = {
      type: param.schema.$_terms.items[0].type,
    };
    if (param.schema.$_terms.items[0].type === 'object') {
      const properties = _formInnerObj(param.schema.$_terms.items[0].$_terms.keys);
      parametersObj[param.key].items.properties = properties;
    }
  }
  return parametersObj;
};

const _generateGetParamObj = (param, queryParam) => {
  let schemaType = {};
  if (param.schema._type === 'array') {
    schemaType = {
      type: param.schema._type,
      items: {
        type: param.schema._inner.items[0]._type,
      },
      style: 'pipeDelimited',
      explode: false,
    };
  } else {
    schemaType = {
      type: param.schema._type,
    };
  }
  const parametersObj = {
    name: param.key,
    schema: schemaType,
    in: queryParam,
  };
  return parametersObj;
};

const _getSchemas = (apiFullPath, apiMethod) => {
  const [parametersArr, postParam] = [[], []];
  let [authRequired, deprecated, summary, isFound, module] = [null, null, null, null, null];
  for (const [schemApiMethod, schemaObj] of Object.entries(schemas)) {
    for (const [schemaApiPath, singleSchemaObj] of Object.entries(schemaObj)) {
      if (singleSchemaObj && apiFullPath === schemaApiPath && apiMethod === schemApiMethod) {
        authRequired = !!isNil(singleSchemaObj?.authRequired);
        deprecated = singleSchemaObj?.deprecated;
        summary = singleSchemaObj?.summary;
        module = singleSchemaObj?.module;
        if (singleSchemaObj.schema) {
          // for array
          if (singleSchemaObj.schema.type === 'array') {
            for (const param of singleSchemaObj.schema.$_terms.items) {
              if (apiMethod === 'get') {
                parametersArr.push(_generateGetParamObj(param, 'query'));
              } else {
                postParam.push(_generatePostPutParamObj(param, 'body'));
              }
              isFound = true;
            }
          } else {
            // for object
            for (const param of singleSchemaObj.schema.$_terms.keys) {
              if (apiMethod === 'get') {
                parametersArr.push(_generateGetParamObj(param, 'query'));
              } else {
                postParam.push(_generatePostPutParamObj(param, 'body'));
              }
              isFound = true;
            }
          }
        }
      }
      if (isFound) {
        break;
      }
    }
    if (isFound) {
      break;
    }
  }
  if (apiMethod !== 'get') {
    parametersArr.push({
      required: true,
      content: {
        'application/json': {
          schema: {
            type: 'object',
            properties: Object.assign({}, ...postParam),
          },
        },
      },
    });
  }
  return { parametersArr, authRequired, deprecated, summary, module };
};

const _sanitizeRoute = (route) => {
  const regex = /(\/api(.*)\/\?)/gm;
  let m;
  /* eslint-disable */
  while ((m = regex.exec(route)) !== null) {
    if (m.index === regex.lastIndex) {
      regex.lastIndex++;
    }
    // The result can be accessed through the `m`-variable.
    let currIndex = -1;
    m.forEach(() => {
      currIndex++;
    });
    return m[currIndex];
  }
  return;
};
const _getDataDogOrExpressRouteStack = (apiRouter) =>
  apiRouter.handle._datadog_orig ? apiRouter.handle._datadog_orig.stack : apiRouter.handle.stack;
const _generateSwaggerApiSyntax = (apiUri) => {
  const apiUrlSplit = apiUri.split('/');
  return apiUrlSplit.map((item) => (item.indexOf(':') > -1 ? `${item.replace(':', '{')}}` : item)).join('/');
};
const _getRequestParam = (reqURI) => {
  const reqParams = [];
  const reqParamsArr = reqURI.split('/');
  for (const reqParam of reqParamsArr) {
    if (reqParam.indexOf(':') >= 0) {
      reqParams.push(reqParam.replace(':', ''));
    }
  }
  return reqParams;
};

const _getController = (router) => {
  const paths = {};
  const apiRouter = router.stack.find((elem) => elem.name === 'router');
  const apiRouteList = Object.values(_getDataDogOrExpressRouteStack(apiRouter));
  const filterRouterList = apiRouteList.filter((elem) => elem.name === 'router');
  for (const singleRoute of filterRouterList) {
    const sanitizeRoute = _sanitizeRoute(singleRoute.regexp.toString().replace(/\\/g, ''));
    const routeStack = _getDataDogOrExpressRouteStack(singleRoute);
    for (const stack of routeStack) {
      const parameters = [];
      const requestBody = [];
      if (stack.route) {
        let [schema, resourceLiteral] = [{}, ''];
        let apiFullPath = stack.route.path.length === 1 ? sanitizeRoute : sanitizeRoute + stack.route.path;
        const apiMethod = Object.keys(stack.route.methods)[0];
        if (apiFullPath === '/V1/labels' && apiMethod === 'get') {
          console.log(apiFullPath, apiMethod, resourceLiteral);
        }

        if (contains(apiMethod, ['put', 'post', 'patch', 'delete'])) {
          schema = _getSchemas(apiFullPath, apiMethod);
          resourceLiteral = schema.module;
          requestBody.push(...schema.parametersArr);
        }
        if (contains(apiMethod, ['get'])) {
          schema = _getSchemas(apiFullPath, apiMethod);
          resourceLiteral = schema.module;
          parameters.push(...schema.parametersArr);
        }
        if (apiFullPath.indexOf(':') >= 0) {
          const reqParams = _getRequestParam(apiFullPath);
          for (const reqParam of reqParams) {
            const swaggerQueryParam = {
              key: reqParam,
              schema: {
                _type: 'string',
              },
            };
            parameters.push(_generateGetParamObj(swaggerQueryParam, 'path'));
          }
          apiFullPath = _generateSwaggerApiSyntax(apiFullPath);
        }
        if (!paths[apiFullPath]) {
          paths[apiFullPath] = {};
        }
        paths[apiFullPath][apiMethod] = {
          tags: [resourceLiteral],
          responses: {},
        };
        if (schema && schema.authRequired) {
          paths[apiFullPath][apiMethod].security = [{ bearerAuth: [] }];
        }
        if (schema && schema.deprecated) {
          paths[apiFullPath][apiMethod].deprecated = schema.deprecated;
        }
        if (schema && schema.summary) {
          paths[apiFullPath][apiMethod].description = schema.summary;
        }
        if (parameters && parameters.length > 0) {
          paths[apiFullPath][apiMethod].parameters = parameters;
        }
        if (requestBody && requestBody.length > 0) {
          // eslint-disable-next-line prefer-destructuring
          paths[apiFullPath][apiMethod].requestBody = requestBody[0];
        }
      }
    }
  }
  return paths;
};

const generateSwaggerDoc = (router) => {
  const routes = _getController(router);
  const doc = {
    openapi: '3.0.1',
    info: {
      title: 'TR BACKEND SWAGGER',
      version: 'v1',
      contact: {
        name: 'Vikram Mistry',
        email: 'vikram@whitehatjr.com',
      },
    },
    servers: [
      {
        description: `${process.env.NODE_ENV} server`,
        url: '/api',
      },
    ],
    paths: routes,
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
        },
      },
    },
  };
  return doc;
};
module.exports = {
  generateSwaggerDoc,
};
