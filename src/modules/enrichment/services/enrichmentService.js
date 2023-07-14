const { define } = require('src/containerHelper');

module.exports = define('enrichmentService', ({ config, constants: { ENRICHMENT_ERROR }, CustomError, httpClient, logger }) => {
  const headers = {
    'Content-Type': 'application/json',
    'x-client-id': config.portfolioHistory.clientId,
    'x-client-secret': config.portfolioHistory.clientSecret,
  };

  const decode = async ({ data }) =>
    httpClient
      .post({
        url: `${config.enrichment.endpoint}/decode`,
        data,
        headers,
      })
      .then((response) => {
        logger.info('Successfully decoded transaction data');
        return response.data;
      })
      .catch((err) => {
        logger.error(`Failed to decode transaction with error`, err);
        throw new CustomError(ENRICHMENT_ERROR.code, ENRICHMENT_ERROR.status);
      });

  const decodeEnrich = async ({ data }) =>
    httpClient
      .post({
        url: `${config.enrichment.endpoint}/decode-enrich`,
        data,
        headers,
      })
      .then((response) => {
        logger.info('Successfully decoded transaction data');
        return response.data;
      })
      .catch((err) => {
        logger.error(`Failed to decode transaction with error`, err);
        throw new CustomError(ENRICHMENT_ERROR.code, ENRICHMENT_ERROR.status);
      });

  return { decode, decodeEnrich };
});
