const axios = require('axios');
const axiosRetry = require('axios-retry');
const omit = require('lodash/omit');

const client = axios.create();

axiosRetry(client, {
  retries: 3,
  // honors Retry-After header if present or defaults to exponential backoff
  retryDelay: (retryCount, error ) => {
    if (error.response?.status === 429 && error.response?.headers['retry-after']) {
      try {
        return parseInt(error.response?.headers['retry-after'], 10) * 1000;
      } catch (e) {
        console.error(e);
      }
    }
    return axiosRetry.exponentialDelay(retryCount)
  },
  retryCondition: (error) => {
    // retries on network errors, retryable errors, and 429 rate limit errors
    return axiosRetry.isNetworkError(error) || axiosRetry.isRetryableError(error) || error.response?.status === 429;
  }
});

module.exports = ({ logger, config }) => {
  const defaultHeaders = {
    accept: 'application/json',
  };

  const defaultOptions = {
    timeout: 10000,
  };

  const call = async ({ url, method, params, data, headers, options }) => {
    const axiosConfig = { url, method, params, data, headers, ...options };
    if (Object.keys(axiosConfig.data).length === 0) {
      delete axiosConfig.data;
    }
    return client(axiosConfig)
      .then((res) => res)
      .catch((err) => {
        logger.error(`Error while calling ${url}`, err);
        throw err;
      });
  };

  const callWithProxy = async ({ url, method, params, data, headers, options }) => {
    const { proxyConfig } = options;
    const { url: proxyUrl, authToken: proxyAuthToken } = config.http.proxy[proxyConfig.mode];
    const axiosConfig = {
      url: proxyUrl,
      method: 'POST',
      data: {
        url,
        method,
        params,
        body: data,
        headers,
      },
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${proxyAuthToken}`,
      },
      ...omit(options, ['proxyConfig']),
    };

    return client(axiosConfig)
      .then((res) => res)
      .catch((err) => {
        logger.error(`Error while calling ${url}`, err);
        throw err;
      });
  };

  const base = async ({ url, method, params = {}, data = {}, headers = defaultHeaders, options = defaultOptions }) => {
    const { proxyConfig } = options;
    if (!proxyConfig) {
      return call({ url, method, params, data, headers, options });
    }
    return callWithProxy({ url, method, params, data, headers, options });
  };

  const get = async ({ url, data = {}, headers, options = {} }) => base({ url, method: 'GET', params: data, headers, options });

  const post = async ({ url, data = {}, headers, options = {} }) => base({ url, method: 'POST', data, headers, options });

  const put = async ({ url, data = {}, headers, options = {} }) => base({ url, method: 'PUT', data, headers, options });

  const patch = async ({ url, data = {}, headers, options = {} }) => base({ url, method: 'PATCH', data, headers, options });

  const _delete = async ({ url, data = {}, headers, options = {} }) => base({ url, method: 'DELETE', data, headers, options });

  return {
    get,
    post,
    put,
    patch,
    delete: _delete,
    defaultHeaders,
    defaultOptions,
  };
};
