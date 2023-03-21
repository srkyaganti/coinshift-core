const { define } = require('src/containerHelper');

module.exports = define(
  'networkTokenService',
  ({
    networkTokenRepository,
    organizationNetworkTokenService,
    web3,
    CustomError,
    constants: { CACHE_EXPIRY, RUNTIME_ERROR, cacheKeys, TOKEN_NOT_FOUND, TOKEN_DEFAULTS },
    cache,
    logger,
    utils,
    nativeTokenUtilService,
  }) => {
    const createNetworkToken = async (data) => {
      const { address, networkId, source } = data;
      let networkToken = await networkTokenRepository.findBy(['id'], { address, networkId, source });
      if (networkToken) {
        logger.info(`Network Token exist for given address ${address} network ${networkId} and source ${source} :: ${JSON.stringify(networkToken)}`);
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Network Token already created');
      }
      const networkTokenObj = { isActive: true, ...data };
      networkToken = await networkTokenRepository.create(networkTokenObj);
      return networkToken;
    };

    const bulkCreateNetworkTokens = (networkTokens) => networkTokenRepository.bulkCreate(networkTokens);

    const findBy = (attributes, search) => networkTokenRepository.findBy(attributes, search);

    const findNetworkTokenBySourceNetworkIdTokenAddress = ({ networkId, source, tokenAddress }) =>
      networkTokenRepository.findBy(['id', 'isActive', 'symbol', 'name'], {
        networkId,
        source,
        address: tokenAddress,
      });

    const updateNetworkToken = async (data, networkTokenId) => {
      let networkToken = await networkTokenRepository.findBy(['id', 'isActive', 'symbol', 'name'], { id: networkTokenId });
      if (!networkToken) {
        logger.info(`Network Token not exist for given networkTokenId ${networkTokenId}`);
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Network Token not created');
      }
      networkToken = networkToken.get({ plain: true });
      data = { ...networkToken, ...data };
      await networkTokenRepository.update(data, networkTokenId);
    };

    // Apply pagination logic later
    const findAllPaginated = ({ pageNo, pageSize }) => {
      const { offset, limit } = utils.pagination(pageNo, pageSize);
      return networkTokenRepository.findAllBy(
        ['id', 'isActive', 'symbol', 'name', 'networkId', 'source', 'address', 'decimal', 'logoUrl'],
        {},
        { offset, limit }
      );
    };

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
          'priceSource',
          'priceSourceId',
          'networkType',
          'isActive',
        ],
        filters
      );

    const findAllByNetworkId = (networkId) =>
      networkTokenRepository.findAllBy(
        ['id', 'isActive', 'symbol', 'name', 'networkType', 'decimal', 'networkId', 'source', 'sourceId', 'networkType', 'address', 'logoUrl'],
        { networkId }
      );

    const findAllByNetworkType = async (networkType) => {
      const networkObj = {};
      const networkList = await networkTokenRepository.findAllBy(
        ['id', 'isActive', 'symbol', 'name', 'networkType', 'decimal', 'networkId', 'sourceId', 'source', 'address', 'logoUrl'],
        { networkType }
      );
      for (let network of networkList) {
        network = network.get({ plain: true });
        networkObj[`${network.networkId}_${network.address}`] = network;
      }
      return networkObj;
    };

    const getTokenMapByNetworkId = async (networkId) => {
      const networkObj = {};
      const networkList = await networkTokenRepository.findAllBy(
        ['id', 'isActive', 'symbol', 'name', 'networkType', 'decimal', 'networkId', 'sourceId', 'source', 'address', 'logoUrl'],
        { networkId }
      );
      for (let network of networkList) {
        network = network.get({ plain: true });
        networkObj[web3.toCheckSum(network.address)] = network;
      }
      return networkObj;
    };

    const activateNetworkTokens = (dataList) => networkTokenRepository.bulkUpdate(dataList);

    const setOrGetCacheByNetworkIdTokenAddress = async (networkId, tokenAddress) => {
      const cacheTokenFamilyExist = await cache.exist(cacheKeys.tokensInfo(networkId));
      let tokenInfo;
      tokenAddress = web3.toCheckSum(tokenAddress);
      if (!cacheTokenFamilyExist) {
        const tokens = await findAllByNetworkId(networkId);
        const promises = [];
        for (let token of tokens) {
          token = token.get({ plain: true });
          token.address = web3.toCheckSum(token.address);
          promises.push(cache.hset(cacheKeys.tokensInfo(token.networkId), token.address, JSON.stringify(token), CACHE_EXPIRY.TOKEN));
          token.address === tokenAddress && (tokenInfo = token);
        }
        await Promise.all(promises);
        logger.info(`Token return from database ${JSON.stringify(tokenInfo)}`);
        return tokenInfo;
      }
      const cacheTokenInfoExist = await cache.hexist(cacheKeys.tokensInfo(networkId), tokenAddress);
      if (!cacheTokenInfoExist) {
        const tokens = await findAllByFilters({ networkId, address: tokenAddress });
        for (let token of tokens) {
          token = token.get({ plain: true });
          token.address = web3.toCheckSum(token.address);
          token.address === tokenAddress && (tokenInfo = token);
          await cache.hset(cacheKeys.tokensInfo(token.networkId), token.address, JSON.stringify(token), CACHE_EXPIRY.TOKEN);
        }
        logger.info(`Token return from database but hash key not exist  ${JSON.stringify(tokenInfo)}`);
        return tokenInfo;
      }
      tokenInfo = await cache.hget(cacheKeys.tokensInfo(networkId), tokenAddress);
      logger.info(`Tokens return from cache ${JSON.stringify(tokenInfo)}`);
      return JSON.parse(tokenInfo);
    };

    const cacheToken = (tokenInfo) =>
      cache.hset(cacheKeys.tokensInfo(tokenInfo.networkId), tokenInfo.address, JSON.stringify(tokenInfo), CACHE_EXPIRY.TOKEN);

    const findInactiveTokens = async (data) => {
      const {
        user: {
          organisation: { id: organisationId },
        },
      } = data;
      // get inactive tokens from networkTokenRepository filter out tokens from
      const attributes = ['id', 'networkId', 'name', 'symbol', 'address', 'logoUrl', 'decimal', 'networkType'];
      const globalInactiveTokens = await networkTokenRepository.findAllBy(attributes, { isActive: false });
      if (!organisationId) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'organizationId is required');
      }
      const organisationNetworkTokens = await organizationNetworkTokenService.findOrganizationNetworkTokenByOrganisationId(organisationId);
      const orgNetworkTokenIdArray = await organisationNetworkTokens.map((organisationNetworkToken) => organisationNetworkToken.networkTokenId);
      const inactiveTokens = globalInactiveTokens.filter((globalInactiveToken) => !orgNetworkTokenIdArray.includes(globalInactiveToken.id));
      return inactiveTokens;
    };

    const validateToken = async (data) => {
      const { networkId, tokenContractAddress } = data;
      const attributes = ['id', 'networkId', 'name', 'symbol', 'address', 'logoUrl', 'decimal', 'networkType'];
      let networkToken = await networkTokenRepository.findBy(attributes, { networkId, address: tokenContractAddress });
      if (networkToken) {
        networkToken = networkToken.get({ plain: true });
        const networkTokenId = networkToken.id;
        delete networkToken.id;
        networkToken.logoUrl = networkToken.logoUrl ? networkToken.logoUrl : TOKEN_DEFAULTS.DEFAULT_LOGO;
        return { networkTokenId, ...networkToken };
      }
      const { success, decimals, name, symbol } = await nativeTokenUtilService.getTokenInfo({ networkId, tokenAddress: tokenContractAddress });
      if (!success) {
        throw new CustomError(TOKEN_NOT_FOUND.code, TOKEN_NOT_FOUND.status, 'Token not found on blockchain');
      }
      return {
        decimal: decimals,
        name,
        symbol,
        address: tokenContractAddress,
        networkId,
        logoUrl: TOKEN_DEFAULTS.DEFAULT_LOGO,
      };
    };

    const findAttributesByFilters = (attributes, filters) => networkTokenRepository.findAll(attributes, filters);

    const getSymbolMap = async (filters) => {
      const results = await networkTokenRepository.findAll(['address', 'symbol', 'logoUrl'], filters);
      const symbolMap = new Map();
      for (let result of results) {
        result = result.get({ plain: true });
        if (!symbolMap.has(result.symbol)) {
          symbolMap.set(result.symbol, result);
        }
      }
      return symbolMap;
    };

    return {
      activateNetworkTokens,
      bulkCreateNetworkTokens,
      createNetworkToken,
      findNetworkTokenBySourceNetworkIdTokenAddress,
      updateNetworkToken,
      findAllByNetworkId,
      findAllPaginated,
      findAllByFilters,
      findAllByNetworkType,
      setOrGetCacheByNetworkIdTokenAddress,
      cacheToken,
      getTokenMapByNetworkId,
      findInactiveTokens,
      validateToken,
      findBy,
      findAttributesByFilters,
      getSymbolMap,
    };
  }
);
