/* eslint-disable no-useless-catch */
const axios = require('axios');
const http = require('http');
const https = require('https');

axios.defaults.timeout = 5000;
axios.defaults.httpAgent = new http.Agent({ timeout: 500 });
axios.defaults.httpsAgent = new https.Agent({ timeout: 500 });

module.exports = ({ logger }) => {
  const defaultHeaders = {
    accept: 'application/json',
  };

  const defaultOptions = {
    timeout: 10000,
  };

  const base = async ({ url, method, params = {}, data = {}, headers = defaultHeaders, options = defaultOptions }) => {
    try {
      return axios({ url, method, params, data, headers, ...options });
    } catch (error) {
      logger.error(
        `Error while calling url: ${url}, method: ${method}, params: ${params}, data: ${data}, headers: ${headers}, options: ${options}`,
        error
      );
      throw error;
    }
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
