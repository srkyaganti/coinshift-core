const { define } = require('src/containerHelper');

module.exports = define('requestIdempotencyService', ({ requestIdempotencyRepository, logger }) => {
  const create = (data) => {
    const dataObj = { requestId: data.requestId, payload: JSON.stringify(data.payload) };
    requestIdempotencyRepository.create(dataObj);
    logger.info(`RequestId ${data.requestId} captured initially`);
  };

  const getReponseByRequestId = (requestId) => {
    const data = requestIdempotencyRepository.findByRequestId(requestId);
    if (!data) {
      logger.info(`RequestId not captured initially`);
    }
    return data.payload;
  };

  return {
    create,
    getReponseByRequestId,
  };
});
