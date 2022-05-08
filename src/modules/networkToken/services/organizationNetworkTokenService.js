const { define } = require('src/containerHelper');

module.exports = define(
  'organizationNetworkTokenService',
  ({ networkTokenRepository, nativeTokenUtilService, organizationNetworkTokenRepository, CustomError, constants: { RUNTIME_ERROR }, utils }) => {
    const createOrganizationNetworkToken = async (data) => {
      const {
        tokenAddress,
        user: {
          organization: { id: organizationId },
          id: userId,
        },
      } = data;
      let { networkTokenId } = data;
      const networkId = parseInt(data.networkId, 10);

      if (!networkTokenId) {
        const { success, decimals, name, symbol } = await nativeTokenUtilService.getTokenInfo({ networkId, tokenAddress });

        if (!success) {
          // TODO: change the error codes
          throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Wallet addresses should be unique');
        }

        const networkToken = await networkTokenRepository.create({
          networkType: 'evm',
          networkId,
          name,
          symbol,
          address: tokenAddress,
          decimal: decimals,
          isActive: false,
          createdBy: userId,
        });

        networkTokenId = networkToken.id;
      }

      return organizationNetworkTokenRepository.create({
        networkTokenId,
        organizationId,
        createdBy: userId,
      });
    };

    // Apply pagination logic later
    const findAllPaginated = ({ pageNo, pageSize }) => {
      const { offset, limit } = utils.pagination(pageNo, pageSize);
      return networkTokenRepository.findAllBy(['id', 'networkTokenId', 'organizationId'], {}, { offset, limit });
    };

    const findAll = () => networkTokenRepository.findAll(['id', 'networkTokenId', 'organizationId']);

    const findAllByFilters = (filters) => networkTokenRepository.findAll(['id', 'networkTokenId', 'organizationId'], filters);

    return {
      createOrganizationNetworkToken,
      findAll,
      findAllPaginated,
      findAllByFilters,
    };
  }
);
