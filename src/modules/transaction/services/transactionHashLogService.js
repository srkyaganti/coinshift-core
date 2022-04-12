const { define } = require('src/containerHelper');

module.exports = define('transactionHashLogService', ({ transactionHashLogRepository }) => {
  const createTransactionHashLog = (data) => transactionHashLogRepository.create(data);

  const getHashLogByTransactionId = (transactionId) =>
    transactionHashLogRepository.findAllBy(['createdBy', 'created_at', 'transactionHash'], { transactionId });

  const createOrUpdate = async (data) => {
    const { transactionHash, transactionId, transactionStatus } = data;
    const transactionHashExist = await transactionHashLogRepository.findBy(['id'], { transactionHash, transactionId });
    if (!transactionHashExist) {
      await createTransactionHashLog(data);
    } else {
      await transactionHashLogRepository.update({ transactionStatus }, transactionId, transactionHash);
    }
  };

  return {
    createTransactionHashLog,
    getHashLogByTransactionId,
    createOrUpdate,
  };
});
