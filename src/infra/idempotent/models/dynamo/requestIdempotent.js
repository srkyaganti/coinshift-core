module.exports = (dynamo, dataTypes) => {
  const RequestIdempotent = dynamo.define('RequestIdempotency', {
    tableName: 'RequestIdempotency',
    hashKey: 'requestId',
    // add the timestamp attributes (updatedAt, createdAt)
    timestamps: true,

    schema: {
      requestId: dynamo.types.uuid(),
      payload: dataTypes.string(),
    },
  });

  return RequestIdempotent;
};
