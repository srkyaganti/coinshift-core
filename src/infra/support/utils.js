const { v4: uuidv4 } = require('uuid');
const { backOff } = require('exponential-backoff');
const pLimit = require('p-limit');
const joi = require('joi');
const jexl = require('jexl');
const dot = require('dot-object');
const { is, map } = require('ramda');
const { nanoid } = require('nanoid');
const { htmlToText: htT } = require('html-to-text');
const slugify = require('slugify');
const referralCodeGenerator = require('referral-code-generator');
const util = require('util');
const retry = require('async-retry');
const lodash = require('lodash');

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
    return { offset, limit };
  };

  const handlePromiseConcurrency = async (plimit, promisesArr) => {
    const limit = pLimit(plimit);
    const tasks = promisesArr.map((promise) => limit(() => promise));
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

  const nanoId = () => nanoid();

  const htmlToText = (text) => htT(text);

  const createSlug = (name) => slugify(name, { lower: true, trim: true, replacement: '-', strict: true, remove: /[*+~.()||'"!:@]/g });

  const generateReferralCode = (name) => referralCodeGenerator.custom('lowercase', name.length, 6, `${name}-`);

  const randomNumber = () => Math.floor(Math.random() * 90000) + 10000;

  const generateSequelizeWhereObj = (searchParams, sequelizeSearch) => {
    const sequelizeSearchParams = {};
    for (const [param, value] of Object.entries(searchParams)) {
      const sequelizeField = sequelizeSearch[param];
      sequelizeField && (sequelizeSearchParams[sequelizeField.where] = value);
    }
    return sequelizeSearchParams;
  };
  const hasProp = (obj, prop) => Object.prototype.hasOwnProperty.call(obj, prop);

  const getPlainObject = (modelObj) => {
    if (!modelObj) {
      return modelObj;
    }
    if (modelObj.dataValues && modelObj.get) {
      return modelObj.get({ plain: true });
    }
    return modelObj;
  };

  const getPlainObjects = (modelObjs) => {
    if (!modelObjs) {
      return modelObjs;
    }
    if (Array.isArray(modelObjs)) {
      return map(modelObjs, (modelObj) => getPlainObject(modelObj));
    }
    return getPlainObject(modelObjs);
  };

  const parseToJSON = (val) => {
    try {
      const res = JSON.parse(val);
      return res;
    } catch (e) {
      return val;
    }
  };

  const generateURIStringFromObject = (uri, obj) => {
    const params = new URLSearchParams(obj);
    uri = `${uri}?${params.toString()}`;
    return uri;
  };

  const addPaddingToSignature = (signature) => {
    let sigV = parseInt(signature.slice(-2), 16);
    (sigV === 0 || sigV === 1) && (sigV += 31);
    (sigV === 27 || sigV === 28) && (sigV += 4);
    const finalSignature = signature.slice(0, -2) + sigV.toString(16);
    return finalSignature;
  };

  const rpcCall = (fn, retries = 5) => retry(() => fn, { retries });

  const sleep = (ms) => util.promisify(setTimeout)(ms);

  function convertKeysToCamelCase(obj) {
    const newObj = {};
    for (const key in obj) {
      const newKey = lodash.camelCase(key);
      newObj[newKey] = obj[key];
    }
    return newObj;
  }

  const generateShortAddressForDisplay = (walletAddress) => (walletAddress ? `${walletAddress.slice(0, 6)}...${walletAddress.slice(-4)}` : '');

  return {
    chunk,
    getUUID,
    retryApi,
    pagination,
    handlePromiseConcurrency,
    valueRequired,
    schemaValidate,
    hasPermission,
    evalExprAndReturnVal,
    dotStringToObj,
    isInstanceOf,
    dotObjToString,
    nanoId,
    htmlToText,
    createSlug,
    generateReferralCode,
    randomNumber,
    generateSequelizeWhereObj,
    hasProp,
    getPlainObjects,
    parseToJSON,
    generateURIStringFromObject,
    addPaddingToSignature,
    sleep,
    rpcCall,
    convertKeysToCamelCase,
    generateShortAddressForDisplay,
  };
};
