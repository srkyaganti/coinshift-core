const { define } = require('src/containerHelper');

module.exports = define(
  'tokenPricesService',
  ({ CustomError, constants, logger, cache }) => {

    const syncPrices = async () => {
      //For all tokens, fetch the token prices and store them in cache
    }

    const getPrices = async ({ networkType, networkId }) => {
      //return token prices and optinally filters for given networkType and networkId
    };

    return {
      bulkCreateOrganization,
      createOrganization,
      findOrganizationByOrganizationId,
    };
  }
);
