const { define } = require('src/containerHelper');

module.exports = define(
  'superTokenService',
  ({
    superTokenRepository,
    web3,
    config,
    bigNumber,
    logger,
    abis: {
      evm: { superToken: superTokenAbi },
    },
  }) => {
    const getBalances = async ({ networkId, accountAddress }) => {
      logger.info(`Getting super token balance for networkId ${networkId} and accountAddress ${accountAddress}`);
      // change get token from service
      const superTokens = await superTokenRepository.findAllByNetworkId(networkId);
      const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
      const superTokenBalanceMap = new Map();
      for (let superToken of superTokens) {
        superToken = superToken.get({ plain: true });
        const { address, name, symbol, decimal, network_token: networkToken } = superToken;
        const superTokenAddress = web3.toCheckSum(address);
        const underlyingAddress = web3.toCheckSum(superToken.network_token.address);
        const superTokenContract = new web3RpcInstance.eth.Contract(superTokenAbi, superTokenAddress);
        let balance = await superTokenContract.methods.balanceOf(accountAddress).call();
        if (balance > 0) {
          balance = bigNumber.div(balance, 10 ** decimal).toNumber();
          superTokenBalanceMap.set(underlyingAddress, { superTokenAddress, balance, symbol, name, underlyingToken: networkToken });
        }
      }
      return superTokenBalanceMap;
    };

    const getSuperTokenByUnderlyingAddressAndNetworkId = ({ networkId, tokenAddress }) =>
      superTokenRepository.findByTokenAddressNetworkId(tokenAddress, networkId);

    const getSuperTokenByUnderlyingAddressesAndNetworkId = async ({ networkId, tokenAddresses }) => {
      const tokens = await superTokenRepository.findAllByTokenAddressesNetworkId(tokenAddresses, networkId);
      const tokenMap = new Map();
      for (let token of tokens) {
        token = token.get({ plain: true });
        tokenMap.set(token.network_token.address, token);
      }
      return tokenMap;
    };

    const getSuperTokenByNetworkId = async ({ networkId }) => {
      const tokens = await superTokenRepository.findAllByNetworkId(networkId);
      const underlyingTokens = [];
      for (let token of tokens) {
        token = token.get({ plain: true });
        underlyingTokens.push(token.network_token);
      }
      return underlyingTokens;
    };

    const getSuperTokenMapByNetworkIdAndAddressFilter = async ({ networkId, filters }) => {
      const tokens = await superTokenRepository.findAllByNetworkId(networkId, filters);
      const tokenMap = new Map();
      for (let token of tokens) {
        token = token.get({ plain: true });
        tokenMap.set(token.address, token);
      }
      return tokenMap;
    };

    const bulkCreate = async (data) => superTokenRepository.bulkCreate(data);

    return {
      getBalances,
      getSuperTokenByUnderlyingAddressAndNetworkId,
      bulkCreate,
      getSuperTokenByUnderlyingAddressesAndNetworkId,
      getSuperTokenByNetworkId,
      getSuperTokenMapByNetworkIdAndAddressFilter,
    };
  }
);
