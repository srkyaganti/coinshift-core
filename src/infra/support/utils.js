const { v4: uuidv4 } = require('uuid');
const { backOff } = require('exponential-backoff');
const Bottleneck = require('bottleneck');
const joi = require('@hapi/joi');
const jexl = require('jexl');
const dot = require('dot-object');
const { is } = require('ramda');

module.exports = ({ logger }) => {
  const getUUID = () => uuidv4();

  const chunk = (items, size = 1000) => {
    const chunks = [];
    // eslint-disable-next-line no-param-reassign
    items = [].concat(...items);
    while (items.length) {
      chunks.push(items.splice(0, size));
    }

    return chunks;
  };

  const pagination = (page, pageSize) => {
    const offset = (page - 1) * pageSize;
    const limit = offset + pageSize;
    return {
      offset,
      limit,
    };
  };

  const handlePromiseConcurrency = async (plimit, promisesArr) => {
    const limiter = new Bottleneck({ maxConcurrent: plimit });
    const tasks = promisesArr.map((promise) => limiter.schedule(() => promise));
    return Promise.all(tasks).then((res) => res);
  };

  const retryApi = async (apiName, fn) => {
    try {
      const response = await backOff(() => fn, {
        jitter: 'full',
        numOfAttempts: 3,
        startingDelay: 1,
        retry: (e, attemptNumber) => {
          logger.error(`${apiName} API failed with exception: ${e}, attemptNumber: ${attemptNumber}`);
          return true;
        },
      });
      return response;
    } catch (error) {
      logger.error(`Error while calling ${apiName}`, error);
      throw error;
    }
  };

  const valueRequired = (data) => Object.values(data).every((val) => !val);

  const schemaValidate = async (schema, validateBody) => {
    await joi.object().validateAsync.call(schema, validateBody, {
      abortEarly: false, // abort after the last validation error
      allowUnknown: true, // allow unknown keys that will be ignored
      stripUnknown: true, // remove unknown keys from the validated data
    });
  };

  const getPermissionNameByRequestType = (requestType) => {
    const request = {
      POST: 'WRITE',
      PUT: 'UPDATE',
      PATCH: 'UPDATE',
      GET: 'READ',
      DELETE: 'DELETE',
    };
    return request[requestType];
  };

  const isInstanceOf = (datatype, obj) => is(datatype, obj);

  const hasPermission = (expressionArr, data) => {
    for (const expresssion of expressionArr) {
      const ruleEval = jexl.evalSync(expresssion, data);
      if (isInstanceOf(Boolean, ruleEval)) {
        return !ruleEval;
      }
    }
    return true;
  };

  const evalExprAndReturnVal = (expression, data) => jexl.evalSync(expression, data);

  const dotStringToObj = (string) => dot.object(string);

  const dotObjToString = (obj) => dot.dot(obj);

  const sanitizedResponse = ({ allowedFields, response }) => {
    let formattedResponse = {};
    for (const field of allowedFields) {
      if (field === '*') {
        const strObj = dotObjToString(response);
        for (const [fieldKey, fieldValue] of Object.entries(strObj)) {
          formattedResponse[fieldKey] = fieldValue;
        }
      } else if (field.startsWith('!') && !field.endsWith('*')) {
        delete formattedResponse[field.replace('!', '')];
      } else if (field.startsWith('!') && field.endsWith('*')) {
        const sanitizedField = field.replace('!', '').replace('*', '');
        for (const fieldKey of Object.keys(formattedResponse)) {
          if (fieldKey.startsWith(sanitizedField)) {
            delete formattedResponse[fieldKey];
          }
        }
      } else {
        const fieldValue = evalExprAndReturnVal(field, response);
        fieldValue && (formattedResponse[field] = fieldValue);
      }
    }
    for (const [fieldKey, fieldValue] of Object.entries(formattedResponse)) {
      formattedResponse[fieldKey] = fieldValue;
    }
    if (Object.entries(formattedResponse).length) {
      formattedResponse = dotStringToObj(formattedResponse);
    }
    return { formattedResponse };
  };

  return {
    chunk,
    getUUID,
    retryApi,
    pagination,
    handlePromiseConcurrency,
    valueRequired,
    schemaValidate,
    getPermissionNameByRequestType,
    hasPermission,
    evalExprAndReturnVal,
    dotStringToObj,
    isInstanceOf,
    sanitizedResponse,
  };
};
