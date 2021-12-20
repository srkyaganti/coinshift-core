const { define } = require("../../../containerHelper");

module.exports = define("fetchGasPricesCron", ({ networkFeeService, constants, cache }) => {

  const start = async () => {
    const promises = [];
    Object.values(constants.networkTypes).forEach(networkType => {
      constants.networkIds[networkType].forEach(networkId => {
        promises.push(networkFeeService.getNetworkFee({ networkType, networkId }));
      })
    });

    const items = await Promise.all(promises);
    const cacheableItems = items.map(({ networkType, networkId, networkFee: value }) => ({
      //TODO: build a cache key generator and use it here
      key:"",
      value,
      expiryInMillis: ''
    }))
    await cache.save(cacheableItems)
    //TODO: create a batch insert method in cache and implement a function with that signature in redis
    // response.map(({ networkType, networkId, networkFee }) => )
  }

  return {
    start
  };
});
