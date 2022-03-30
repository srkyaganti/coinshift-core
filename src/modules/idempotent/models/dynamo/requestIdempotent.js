module.exports = (dynamo, dataTypes) => {
  const RequestIdempotent = dynamo.define('RequestIdempotency', {
    tableName: 'RequestIdempotency',
    hashKey: 'requestId',
    // add the timestamp attributes (updatedAt, createdAt)
    timestamps: false,
    schema: {
      requestId: dynamo.types.uuid(),
      payload: dataTypes.string(),
      expiration: dataTypes.number(),
    },
  });

  return RequestIdempotent;
};
