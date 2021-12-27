const Web3 = require('web3');
const { MultiCall } = require('eth-multicall');
const { define } = require('src/containerHelper');

module.exports = define(
  'networkTokenDecimalAbiService',
  ({ config, logger }) => {
    const getTokenDecimals = async (networkId, tokenAddresses) => {
      const result = {};
      const web3 = new Web3(
        new Web3.providers.HttpProvider(
          config.networks[networkId].networkRpcUrl
        )
      );
      const { multiCallContract } = config.networks[networkId];
      const multicall = new MultiCall(web3, multiCallContract);

      const tokenInfo = [];
      tokenAddresses.forEach((address) => {
        try {
          const info = new web3.eth.Contract(
            config.gnosisSafeTokenAbi,
            address.trim()
          );
          tokenInfo.push({
            decimals: info.methods.decimals(),
            uniqueIdentifier: `${networkId}-${address}`,
          });
        } catch (error) {
          logger.error(
            `Failed to create token decimals request for address: ${address} with error`,
            error
          );
        }
      });
      const [tokenInfoResult] = await multicall.all([tokenInfo]);
      for (const token of tokenInfoResult) {
        result[tokenInfo.uniqueIdentifier] = token.decimals;
      }
      return result;
    };

    return {
      getTokenDecimals,
    };
  }
);
