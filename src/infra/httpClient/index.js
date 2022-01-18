/* eslint-disable no-useless-catch */
const axios = require('axios');

module.exports = () => {
  const get = async (url, data, headers) => {
    const result = await axios
      .get(url, { params: data, headers })
      .catch((err) => Promise.reject(err));
    return result;
  };

  const post = async (url, data, headers) => {
    const result = await axios
      .post(url, data, { headers })
      .catch((err) => Promise.reject(err));
    return result;
  };

  const put = async (url, data, headers) => {
    const result = await axios
      .put(url, data, { headers })
      .catch((err) => Promise.reject(err));
    return result;
  };

  const patch = async (url, data, headers) => {
    const result = await axios
      .patch(url, data, { headers })
      .catch((err) => Promise.reject(err));
    return result;
  };

  return {
    get,
    post,
    put,
    patch,
  };
};
