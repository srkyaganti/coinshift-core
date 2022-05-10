const { define } = require('src/containerHelper');

module.exports = define(
  'organizationNetworkTokenService',
  ({
    networkTokenRepository,
    nativeTokenUtilService,
    organizationNetworkTokenRepository,
    CustomError,
    constants: { NATIVE_TOKEN_NOT_FOUND, ORG_NETWORK_TOKEN_NOT_FOUND },
    utils,
  }) => {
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
          throw new CustomError(NATIVE_TOKEN_NOT_FOUND.code, NATIVE_TOKEN_NOT_FOUND.status, 'Network token not found');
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
      // TODO: find by network token Id first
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

    const findOrganizationNetworkTokenByOrganisationId = (organisationId) =>
      organizationNetworkTokenRepository.findAll(['id', 'networkTokenId', 'organisationId'], { organisationId, isActive: true });

    const updateOrganizationNetworkToken = async (data, organizationNetworkTokenId) => {
      const organizationNetworkToken = await organizationNetworkTokenRepository.findBy(['id'], { id: organizationNetworkTokenId });
      if (organizationNetworkToken) {
        organizationNetworkTokenRepository.update(data, organizationNetworkTokenId);
      }
      throw new CustomError(ORG_NETWORK_TOKEN_NOT_FOUND.code, ORG_NETWORK_TOKEN_NOT_FOUND.status, 'Organisation Network token not found');
    };

    return {
      createOrganizationNetworkToken,
      findAll,
      findAllPaginated,
      findAllByFilters,
      updateOrganizationNetworkToken,
      findOrganizationNetworkTokenByOrganisationId,
    };
  }
);
