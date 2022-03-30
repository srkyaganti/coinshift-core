const { map } = require('ramda');
const { define } = require('src/containerHelper');

module.exports = define('requestIdempotencyRepository', ({ dynamo, date, logger }) => {
  const RequestIdempotencyModel = dynamo.dynamo.models.RequestIdempotency;
  const create = async (data) => {
    const EXPIRATION_IN_SEC = 120000;
    const expirationTime = date.addSecondsToCurrentTime(EXPIRATION_IN_SEC, date.currentMomentDateTime()).unix();
    await RequestIdempotencyModel.create({ ...data, expiration: expirationTime });
  };

  const findByRequestId = async (requestId) => {
    const curentTimestamp = date.currentMomentDateTime().unix();
    return new Promise((resolve, reject) => {
      RequestIdempotencyModel.query(requestId)
        .filterExpression('expiration >= :t')
        .expressionAttributeValues({ ':t': curentTimestamp })
        .exec((err, data) => {
          if (err) {
            logger.error(`Error while fetching records `, err);
            reject(err);
          }
          return resolve(data?.Items[0]?.attrs);
        });
    });
  };

  return {
    create,
    findByRequestId,
  };
});
