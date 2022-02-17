/* eslint-disable no-useless-catch */
const axios = require('axios');
const http = require('http');
const https = require('https');

axios.defaults.timeout = 5000;
axios.defaults.httpAgent = new http.Agent({ timeout: 500 });
axios.defaults.httpsAgent = new https.Agent({ timeout: 500 });

module.exports = ({ logger }) => {
  const get = async (url, data, headers) => {
    try {
      let result;
      if (!!data) {
        result = await axios.get(url, { params: data, headers });
      } else {
        result = await axios.get(url, { headers });
      }
      return result;
    } catch (error) {
      logger.error(`Error while calling ${url}`, error);
      throw error;
    }
  };

  const post = async (url, data, headers) => {
    try {
      const result = await axios.post(url, data, { headers });
      return result;
    } catch (error) {
      logger.error(`Error while calling ${url}`, error);
      throw error;
    }
  };

  const put = async (url, data, headers) => {
    try {
      const result = await axios.put(url, data, { headers });
      return result;
    } catch (error) {
      logger.error(`Error while calling ${url}`, error);
      throw error;
    }
  };

  const patch = async (url, data, headers) => {
    try {
      const result = await axios.patch(url, data, { headers });
      return result;
    } catch (error) {
      logger.error(`Error while calling ${url}`, error);
      throw error;
    }
  };

  return {
    get,
    post,
    put,
    patch,
  };
};
