const { define } = require('src/containerHelper');
const { gql } = require('graphql-request');

module.exports = define(
  'superTokenSyncJobService',
  ({
    web3,
    logger,
    networkTokenService,
    superTokenService,
    graphqlClient,
    utils,
    constants: {
      URLS: {
        SUPERFLUID: { NETWORKS },
      },
    },
  }) => {
    const _getSuperTokenQuery = ({ offset }) => gql`
      query GetListedSuperTokens {
        tokens(where: { isListed: true, isSuperToken: true }, first: 100, skip: ${offset}, orderBy: createdAtTimestamp) {
          name
          symbol
          decimals
          id
          underlyingToken {
            id
            name
            symbol
            decimals
          }
        }
      }
    `;

    const sync = async () => {
      const BATCH_SIZE = 20;
      logger.info('Started Super token sync job');
      for (const [networkId, endpoint] of Object.entries(NETWORKS)) {
        let underlyingAddresses = [];
        const superTokenMap = new Map();
        let offset = 0;
        let query = _getSuperTokenQuery({ offset });
        let superTokensList = await graphqlClient.get({ endpoint, query }).catch();
        while (superTokensList?.tokens && superTokensList.tokens.length > 0) {
          logger.info(`Fetching ${superTokensList.tokens.length} tokens of networkId ${networkId}`);
          for (const superToken of superTokensList.tokens) {
            if (superToken?.underlyingToken?.id) {
              underlyingAddresses.push(web3.toCheckSum(superToken?.underlyingToken?.id));
              superTokenMap.set(web3.toCheckSum(superToken?.underlyingToken?.id), {
                name: superToken.name,
                symbol: superToken.symbol,
                decimal: superToken.decimals,
                address: superToken.id,
              });
            }
          }
          offset += 100;
          query = _getSuperTokenQuery({ offset });
          superTokensList = await graphqlClient.get({ endpoint, query }).catch();
        }
        if (underlyingAddresses.length > 0) {
          underlyingAddresses = utils.chunk(underlyingAddresses, BATCH_SIZE);
          for (const underlyingAddressesChunk of underlyingAddresses) {
            logger.info(`Batch Insert ${underlyingAddressesChunk.length} tokens of networkId ${networkId}`);
            const bulkCreateData = [];
            const networkTokensInfo = await networkTokenService.findAttributesByFilters(['id', 'address'], {
              address: underlyingAddressesChunk,
              networkId,
            });
            for (let networkToken of networkTokensInfo) {
              networkToken = networkToken.get({ plain: true });
              const { id: networkTokenId, address: tokenAddress } = networkToken;
              if (superTokenMap.has(tokenAddress)) {
                const superTokenInfo = superTokenMap.get(tokenAddress);
                bulkCreateData.push({ networkTokenId, ...superTokenInfo });
              }
            }
            bulkCreateData.length > 0 && (await superTokenService.bulkCreate(bulkCreateData));
          }
        }
      }
    };

    return { sync };
  }
);
