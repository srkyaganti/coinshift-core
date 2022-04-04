const { define } = require('src/containerHelper');

module.exports = define('transactionHashLogService', ({ transactionHashLogRepository }) => {
  const createTransactionHashLog = (data) => transactionHashLogRepository.create(data);

  const getHashLogByTransactionId = (transactionId) =>
    transactionHashLogRepository.findAllBy(['createdBy', 'created_at', 'transactionHash'], { transactionId });

  return {
    createTransactionHashLog,
    getHashLogByTransactionId,
  };
});
