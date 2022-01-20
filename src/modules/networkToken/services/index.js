const { define } = require('src/containerHelper');

module.exports = define(
  'networkTokenService',
  ({
    networkTokenRepository,
    CustomError,
    constants,
    logger,
    utils,
    cache,
  }) => {
    const createNetworkToken = async (data) => {
      await cache.set('test', 'vikram');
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
        isActive: true,
        ...data,
      };
      networkToken = await networkTokenRepository.create(networkTokenObj);
      return networkToken;
    };

    const bulkCreateNetworkTokens = (networkTokens) =>
      networkTokenRepository.bulkCreate(networkTokens);

    const findNetworkTokenBySourceNetworkIdTokenAddress = ({
      networkId,
      source,
      tokenAddress,
    }) =>
      networkTokenRepository.findBy(['id', 'isActive', 'symbol', 'name'], {
        networkId,
        source,
        address: tokenAddress,
      });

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
      data = { ...networkToken, ...data };
      await networkTokenRepository.update(data, networkTokenId);
    };

    // Apply pagination logic later
    const findAllPaginated = ({ pageNo, pageSize }) => {
      const { offset, limit } = utils.pagination(pageNo, pageSize);
      return networkTokenRepository.findAllBy(
        [
          'id',
          'isActive',
          'symbol',
          'name',
          'networkId',
          'source',
          'address',
          'decimal',
          'logoUrl',
        ],
        {},
        { offset, limit }
      );
    };

    const findAll = () =>
      networkTokenRepository.findAll([
        'id',
        'networkId',
        'name',
        'symbol',
        'address',
        'source',
        'sourceId',
        'logoUrl',
        'decimal',
        'networkType',
        'decimal',
        'isActive',
      ]);

    const findAllByFilters = (filters) =>
      networkTokenRepository.findAll(
        [
          'id',
          'networkId',
          'name',
          'symbol',
          'address',
          'source',
          'sourceId',
          'logoUrl',
          'decimal',
          'networkType',
          'decimal',
          'isActive',
        ],
        filters
      );

    const findAllByNetworkId = (networkId) =>
      networkTokenRepository.findAllBy(
        [
          'id',
          'isActive',
          'symbol',
          'name',
          'networkType',
          'networkId',
          'source',
          'networkType',
          'address',
          'logoUrl',
        ],
        { networkId }
      );

    const findAllByNetworkType = async (networkType) => {
      const networkObj = {};
      const networkList = await networkTokenRepository.findAllBy(
        [
          'id',
          'isActive',
          'symbol',
          'name',
          'networkType',
          'decimal',
          'networkId',
          'sourceId',
          'source',
          'address',
          'logoUrl',
        ],
        { networkType }
      );
      for (let network of networkList) {
        network = network.get({ plain: true });
        networkObj[`${network.networkId}_${network.address}`] = network;
      }
      return networkObj;
    };

    return {
      bulkCreateNetworkTokens,
      createNetworkToken,
      findNetworkTokenBySourceNetworkIdTokenAddress,
      updateNetworkToken,
      findAll,
      findAllByNetworkId,
      findAllPaginated,
      findAllByFilters,
      findAllByNetworkType,
    };
  }
);
