const { define } = require('src/containerHelper');

module.exports = define('networkTokenJobUtilService', ({ utils }) => {
  const getNetworkTokenObj = (data) => {
    const isUndefined = utils.valueRequired(data);
    if (isUndefined) {
      throw new Error(`Please defined object properly ${JSON.stringify(data)}`);
    }
    const {
      NETWORK_TYPE,
      networkId,
      name,
      symbol,
      address,
      SOURCE,
      id,
      logoUrl,
    } = data;
    const payload = {
      networkType: NETWORK_TYPE,
      networkId,
      name,
      symbol: symbol.toUpperCase(),
      address,
      source: SOURCE,
      sourceId: id,
      isActive: 1,
      logoUrl,
    };
    return payload;
  };

  getNetworkTokenObj({
    networkType: 'evm',
    networkId: 1,
    name: '0chain',
    symbol: 'ZCN',
    address: '0xb9ef770b6a5e12e45983c5d80545258aa38f3b78',
    source: 'COIN_GECKO',
    sourceId: '0chain',
    isActive: 1,
    logoUrl:
      'https://assets.coingecko.com/coins/images/4934/large/0_Black-svg.png?1600757954',
  });

  return {
    getNetworkTokenObj,
  };
});
