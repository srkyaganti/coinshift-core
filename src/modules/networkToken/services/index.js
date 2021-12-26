const { define } = require('src/containerHelper');

module.exports = define(
  'networkTokenService',
  ({ networkTokenRepository, CustomError, constants, logger }) => {
    const createNetworkToken = async (data) => {
      const { address, networkId, source } = data;
      let networkToken = await networkTokenRepository.findBy(['id'], {
        address,
        networkId,
        source,
      });
      if (networkToken) {
        logger.info(
          `Network Token exist for given address ${address} network ${networkId} and source ${source} :: ${JSON.stringify(
            networkToken
          )}`
        );
        throw new CustomError(
          constants.RUNTIME_ERROR.code,
          constants.RUNTIME_ERROR.status,
          'Network Token already created'
        );
      }
      const networkTokenObj = {
        isActive: 1,
        ...data,
      };
      networkToken = await networkTokenRepository.create(networkTokenObj);
      return networkToken;
    };

    const bulkCreateNetworkTokens = async (networkTokens) =>
      await networkTokenRepository.bulkCreate(networkTokens);

    const findNetworkTokenBySourceNetworkIdTokenAddress = async ({
      networkId,
      source,
      tokenAddress,
    }) => {
      return await networkTokenRepository.findBy(
        ['id', 'isActive', 'symbol', 'name'],
        { networkId, source: source, address: tokenAddress }
      );
    };

    const updateNetworkToken = async (data, networkTokenId) => {
      let networkToken = await networkTokenRepository.findBy(
        ['id', 'isActive', 'symbol', 'name'],
        { id: networkTokenId }
      );
      if (!networkToken) {
        logger.info(
          `Network Token not exist for given networkTokenId ${networkTokenId}`
        );
        throw new CustomError(
          constants.RUNTIME_ERROR.code,
          constants.RUNTIME_ERROR.status,
          'Network Token not created'
        );
      }
      networkToken = networkToken.get({ plain: true });
      networkToken = { ...networkToken, ...data };
      await networkTokenRepository.update(data, networkTokenId);
    };

    // Apply pagination logic later
    const findAll = async (pageNo, pageSize) => {
      return await networkTokenRepository.findAllBy([
        'id',
        'isActive',
        'symbol',
        'name',
        'networkId',
        'source',
      ]);
    };

    // Apply pagination logic later
    const findAllByNetworkId = async (networkId) => {
      return await networkTokenRepository.findAllBy(
        ['id', 'isActive', 'symbol', 'name', 'networkId', 'source'],
        { networkId }
      );
    };

    return {
      bulkCreateNetworkTokens,
      createNetworkToken,
      findNetworkTokenBySourceNetworkIdTokenAddress,
      updateNetworkToken,
      findAll,
      findAllByNetworkId,
    };
  }
);
