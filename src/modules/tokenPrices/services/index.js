const { define } = require('src/containerHelper');

module.exports = define('tokenPricesService', () => {
  const getPrices = async () => {
    // return token prices from cache and optinally filters for given networkType and networkId
  };

  return {
    getPrices,
  };
});
