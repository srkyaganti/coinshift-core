const Web3 = require('web3');
const { MultiCall } = require('eth-multicall');
const { define } = require('src/containerHelper');
const retry = require('async-retry');

module.exports = define('networkTokenDecimalAbiService', ({ config, logger, abis }) => {
  const getTokenDecimals = async (networkId, tokenAddresses) => {
    const result = {};
    const web3 = new Web3(new Web3.providers.HttpProvider(config.networks[networkId].networkRpcUrl));
    const { multiCallContract } = config.networks[networkId];
    const multicall = new MultiCall(web3, multiCallContract);

    const tokenInfo = [];
    tokenAddresses.forEach((address) => {
      try {
        const info = new web3.eth.Contract(abis.evm.erc20, address.trim());
        tokenInfo.push({
          decimals: info.methods.decimals(),
          uniqueIdentifier: `${networkId}-${address}`,
        });
      } catch (error) {
        logger.error(`Failed to create token decimals request for address: ${address} with error`, error);
      }
    });
    const [tokenInfoResult] = await retry(() => multicall.all([tokenInfo]), {
      retries: 3,
    });
    for (const token of tokenInfoResult) {
      result[token.uniqueIdentifier] = token.decimals;
    }
    return result;
  };

  const getNetworkTokenDecimals = async (networkId, tokenAddresses) => {
    const result = {};
    const web3 = new Web3(new Web3.providers.HttpProvider(config.networks[networkId].networkRpcUrl));
    const { multiCallContract } = config.networks[networkId];
    const multicall = new MultiCall(web3, multiCallContract);

    const tokenInfo = [];
    tokenAddresses.forEach((address) => {
      try {
        const info = new web3.eth.Contract(abis.evm.erc20, address.trim());
        tokenInfo.push({
          decimals: info.methods.decimals(),
          address,
        });
      } catch (error) {
        logger.error(`Failed to create token decimals request for address: ${address} with error`, error);
      }
    });
    const [tokenInfoResult] = await retry(() => multicall.all([tokenInfo]), {
      retries: 3,
    });
    for (const { address, decimals } of tokenInfoResult) {
      result[address] = decimals;
    }
    return result;
  };

  return {
    getTokenDecimals,
    getNetworkTokenDecimals,
  };
});
