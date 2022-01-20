const { define } = require('src/containerHelper');

module.exports = define('networkTokenJobUtilService', ({ utils }) => {
  const getNetworkTokenObj = (data) => {
    const isUndefined = utils.valueRequired(data);
    if (isUndefined) {
      throw new Error(`Please defined object properly ${JSON.stringify(data)}`);
    }
    const {
      networkType,
      networkId,
      name,
      symbol,
      address,
      source,
      sourceId,
      priceSource,
      priceSourceId,
      logoUrl,
    } = data;
    const payload = {
      networkType,
      networkId,
      name,
      symbol: symbol.toUpperCase(),
      address,
      source,
      sourceId,
      priceSource,
      priceSourceId,
      isActive: true,
      logoUrl,
    };
    return payload;
  };

  return {
    getNetworkTokenObj,
  };
});
