const { define } = require('src/containerHelper');

module.exports = define('transactionUserService', ({ transactionUserActionRepository, constants: { TRANSACTION } }) => {
  const createTransactionUser = async (data) => transactionUserActionRepository.create(data);

  const updateTransactionUser = async (data, userId, transactionId) => transactionUserActionRepository.update(data, userId, transactionId);

  const getUserActionsForTransactionId = async (transactionId) =>
    transactionUserActionRepository.findAllBy(['id', 'transactionId', 'userId', 'signingAddress', 'signature', 'action', 'updatedAt'], {
      transactionId,
    });

  const getExecutedActionByTransactionIdAction = async (transactionId, action) =>
    transactionUserActionRepository.findAllBy(['id', 'transactionId', 'userId', 'signingAddress', 'signature', 'action'], { transactionId, action });

  const getUserActionByUserIdTransactionIdAction = async (userId, transactionId, action) =>
    transactionUserActionRepository.findBy(['id', 'transactionId', 'userId', 'signingAddress', 'signature', 'action'], {
      transactionId,
      userId,
      action,
    });

  const getUserActionCountByTransactionIds = async (userActionCountObj) => {
    const transactionIds = Array.from(Object.keys(userActionCountObj));
    const transactionUserActions = await transactionUserActionRepository.findAllBy(
      ['id', 'transactionId', 'userId', 'signingAddress', 'signature', 'action'],
      {
        transactionId: transactionIds,
      }
    );
    const uniqueMap = new Map();
    for (let transactionUserAction of transactionUserActions) {
      transactionUserAction = transactionUserAction.get({ plain: true });
      transactionUserAction.executor = [TRANSACTION.USER_ACTION_STATUS.APPROVE_EXECUTE, TRANSACTION.USER_ACTION_STATUS.REJECT_EXECUTE].includes(
        transactionUserAction.action
      );
      let currentAction = '';
      if ([TRANSACTION.USER_ACTION_STATUS.APPROVE_EXECUTE, TRANSACTION.USER_ACTION_STATUS.APPROVE].includes(transactionUserAction.action)) {
        currentAction = TRANSACTION.USER_ACTION_STATUS.APPROVE;
      }
      if ([TRANSACTION.USER_ACTION_STATUS.REJECT_EXECUTE, TRANSACTION.USER_ACTION_STATUS.REJECT].includes(transactionUserAction.action)) {
        currentAction = TRANSACTION.USER_ACTION_STATUS.REJECT;
      }
      const isApproved = [TRANSACTION.USER_ACTION_STATUS.APPROVE_EXECUTE, TRANSACTION.USER_ACTION_STATUS.APPROVE].includes(
        transactionUserAction.action
      );
      const isRejected = [TRANSACTION.USER_ACTION_STATUS.REJECT_EXECUTE, TRANSACTION.USER_ACTION_STATUS.REJECT].includes(
        transactionUserAction.action
      );
      if (!uniqueMap.has(`${transactionUserAction.transactionId}-${transactionUserAction.userId}-${currentAction}`)) {
        isApproved && (userActionCountObj[transactionUserAction.transactionId].approvedCount += 1);
        isRejected && (userActionCountObj[transactionUserAction.transactionId].rejectedCount += 1);
        uniqueMap.set(`${transactionUserAction.transactionId}-${transactionUserAction.userId}-${currentAction}`);
      }
    }
    return userActionCountObj;
  };

  // this function should be used only to update timestamp or signature for same action
  const captureOrReplaceAction = async (dataArr) => {
    await transactionUserActionRepository.bulkCreate(dataArr);
    await transactionUserActionRepository.bulkUpdate(dataArr);
  };

  return {
    createTransactionUser,
    updateTransactionUser,
    getUserActionCountByTransactionIds,
    getUserActionsForTransactionId,
    getUserActionByUserIdTransactionIdAction,
    captureOrReplaceAction,
    getExecutedActionByTransactionIdAction,
  };
});
