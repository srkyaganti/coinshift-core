const { map } = require('ramda');
const { define } = require('src/containerHelper');

module.exports = define('requestIdempotencyRepository', ({ dynamo, date, logger }) => {
  const RequestIdempotencyModel = dynamo.dynamo.models.RequestIdempotency;
  const create = async (data) => {
    const EXPIRATION_IN_SEC = 120;
    const expirationTime = date.formatDate(date.addSecondsToCurrentTime(EXPIRATION_IN_SEC, date.currentMomentDateTime()), 'YYYY-MM-DDTHH:mm:ss');
    console.log(expirationTime);
    await RequestIdempotencyModel.create({ ...data, expiration: expirationTime });
  };

  const findByRequestId = async (requestId) => {
    const currentTime = date.formatDate(date.currentMomentDateTime(), 'YYYY-MM-DDTHH:mm:ss');
    return new Promise((resolve, reject) => {
      RequestIdempotencyModel.query(requestId)
        .filter('expiration')
        .lt(currentTime)
        .exec((err, data) => {
          if (err) {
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
