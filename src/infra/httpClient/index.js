/* eslint-disable no-useless-catch */
const axios = require('axios');

module.exports = ({ logger }) => {
  const get = async (url, data, headers) => {
    try {
      const result = await axios.get(url, { params: data, headers });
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
