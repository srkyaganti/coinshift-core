const Web3 = require('web3');
const { Multicall } = require('ethereum-multicall');
const { define } = require('src/containerHelper');

module.exports = define('networkTokenDecimalAbiService', ({ config }) => {
  const DECIMALS_ABI = [{"constant":true,"inputs":[],"name":"decimals","outputs":[{"name":"","type":"uint8"}],"payable":false,"stateMutability":"view","type":"function"}]

  const getTokenDecimals = async (networkId, tokenAddresses) => {
    const result = {};
    const web3 = new Web3(new Web3.providers.HttpProvider(config.networks[networkId].networkRpcUrl));
    const multicall = new Multicall({ web3Instance: web3, tryAggregate: true });
    const tokenInfo = tokenAddresses.map((address) => ({
        reference: address,
        contractAddress: address,
        abi: DECIMALS_ABI,
        calls: [
          { reference: 'decimal', methodName: 'decimals', methodParameters: [] },
        ]
    }));
    const { results } = await multicall.call(tokenInfo);
    Object.entries(results).forEach(([address, { callsReturnContext }]) => {
      result[`${networkId}-${address}`] = callsReturnContext[0].returnValues[0]
    });
    return result;
  };

  const getNetworkTokenDecimals = async (networkId, tokenAddresses) => {
    const result = {};
    const web3 = new Web3(new Web3.providers.HttpProvider(config.networks[networkId].networkRpcUrl));
    const multicall = new Multicall({ web3Instance: web3, tryAggregate: true });

    const tokenInfo = tokenAddresses.map((address) => ({
      reference: address,
      contractAddress: address,
      abi: DECIMALS_ABI,
      calls: [
        { reference: 'decimals', methodName: 'decimals', methodParameters: [] },
      ]
    }));

    const { results } = await multicall.call(tokenInfo);
    Object.entries(results).forEach(([address, { callsReturnContext }]) => {
      result[address] = callsReturnContext[0].returnValues[0]
    });
    return result;
  };

  return {
    getTokenDecimals,
    getNetworkTokenDecimals,
  };
});
