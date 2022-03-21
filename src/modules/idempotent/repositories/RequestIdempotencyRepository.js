const { define } = require('src/containerHelper');

module.exports = define('requestIdempotencyRepository', ({ dynamo }) => {
  const RequestIdempotencyModel = dynamo.dynamo.models.RequestIdempotency;
  const create = async (data) => RequestIdempotencyModel.create(data);

  const findByRequestId = (requestId) => RequestIdempotencyModel.get(requestId, { ConsistentRead: true });

  return {
    create,
    findByRequestId,
  };
});
