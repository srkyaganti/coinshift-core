const { define } = require('src/containerHelper');

module.exports = define('networkTokenJobUtilService', ({ utils }) => {
  const getNetworkTokenObj = (data) => {
    const isUndefined = utils.valueRequired(data);
    if (isUndefined) {
      throw new Error(`Please defined object properly ${JSON.stringify(data)}`);
    }
    return data;
  };

  return {
    getNetworkTokenObj,
  };
});
