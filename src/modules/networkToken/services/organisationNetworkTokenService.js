const { define } = require('src/containerHelper');
const { ACCOUNT } = require('../../../constants');

module.exports = define(
  'organizationNetworkTokenService',
  ({
    networkTokenRepository,
    organizationNetworkTokenRepository,
    CustomError,
    constants: { ORG_NETWORK_TOKEN_NOT_FOUND, ORG_NETWORK_TOKEN_EXIST, TOKEN_DEFAULTS },
    utils,
  }) => {
    const createOrganisationNetworkToken = async (reqBody) => {
      const {
        data,
        user: {
          organisation: { id: organisationId },
          id: userId,
        },
      } = reqBody;
      let { networkTokenId } = data;
      const networkId = parseInt(data.networkId, 10);
      if (!networkTokenId) {
        const networkToken = await networkTokenRepository.findBy(['id'], { networkId, address: data.tokenContractAddress });
        if (!networkToken) {
          const networkTokenCreated = await networkTokenRepository.create({
            networkType: 'evm',
            networkId,
            name: data.name,
            symbol: data.symbol,
            address: data.tokenContractAddress,
            decimal: data.decimal,
            logoUrl: data.logoUrl ? data.logoUrl : TOKEN_DEFAULTS.DEFAULT_LOGO,
            isActive: false,
            createdBy: userId,
          });
          networkTokenId = networkTokenCreated.id;
        } else {
          networkTokenId = networkToken.id;
        }
      }
      const orgNetworkToken = await organizationNetworkTokenRepository.findBy(['id', 'isActive'], { organisationId, networkTokenId });
      if (orgNetworkToken) {
        const activeStatusMessage = orgNetworkToken.isActive ? 'with active status' : 'with inactive status';
        throw new CustomError(
          ORG_NETWORK_TOKEN_EXIST.code,
          ORG_NETWORK_TOKEN_EXIST.status,
          `Organisation Network Token already exist ${activeStatusMessage}`
        );
      }
      return organizationNetworkTokenRepository.create({
        networkTokenId,
        organisationId,
        createdBy: userId,
        isActive: true,
      });
    };

    // Apply pagination logic later
    const findAllPaginated = ({ pageNo, pageSize }) => {
      const { offset, limit } = utils.pagination(pageNo, pageSize);
      return networkTokenRepository.findAllBy(['id', 'networkTokenId', 'organizationId'], {}, { offset, limit });
    };

    const findAll = () => organizationNetworkTokenRepository.findAll(['id', 'networkTokenId', 'organizationId']);

    const findAllByFilters = (filters) => organizationNetworkTokenRepository.findAll(['id', 'networkTokenId'], filters);

    const findOrganizationNetworkTokenByOrganisationId = (organisationId) =>
      organizationNetworkTokenRepository.findAll(['id', 'networkTokenId', 'organisationId'], { organisationId, isActive: true });

    const updateOrganisationNetworkToken = async (data, organizationNetworkTokenId) => {
      const organizationNetworkToken = await organizationNetworkTokenRepository.findBy(['id'], { id: organizationNetworkTokenId });
      if (organizationNetworkToken) {
        organizationNetworkTokenRepository.update(data, organizationNetworkTokenId);
      }
      throw new CustomError(ORG_NETWORK_TOKEN_NOT_FOUND.code, ORG_NETWORK_TOKEN_NOT_FOUND.status, 'Organisation Network token not found');
    };

    return {
      createOrganisationNetworkToken,
      findAll,
      findAllPaginated,
      findAllByFilters,
      updateOrganisationNetworkToken,
      findOrganizationNetworkTokenByOrganisationId,
    };
  }
);
