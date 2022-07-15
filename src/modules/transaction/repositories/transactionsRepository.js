const { define } = require('src/containerHelper');
const { Op } = require('sequelize');

module.exports = define('transactionRepository', ({ sequelize, constants: { TRANSACTION } }) => {
  const transactionModel = sequelize.transaction;
  const transactionUserActionModel = sequelize.transaction_user_action;
  const transactionOperationModel = sequelize.transaction_operation;
  const accountModel = sequelize.account;
  const userModel = sequelize.user;
  const transactionHashLogModel = sequelize.transaction_hash_log;

  const create = async (data) => transactionModel.create(data);

  const findAllBy = async (attributesArr, search) => transactionModel.findAll({ attributes: attributesArr, where: search });

  const findBy = async (attributesArr, search) => transactionModel.findOne({ attributes: attributesArr, where: search });

  const findAndCountAll = async (attributesArr, search, orderBy) =>
    transactionModel.findAndCountAll({
      attributes: attributesArr,
      where: search,
      order: [[orderBy, 'DESC']],
    });

  const update = async (data, id) => transactionModel.update(data, { where: { id } });

  // TODO: to be deleted
  // const updateByTransactionHash = async (data, transactionHash) => transactionModel.update(data, { where: { transactionHash } });

  const findNonSubmittedTransactionByAccountId = (accountId, organisationId) =>
    transactionModel.count({
      where: {
        accountId,
        organisationId,
        executionStatus: [TRANSACTION.EXECUTION_STATUS.CREATED, TRANSACTION.EXECUTION_STATUS.SUBMITTED],
      },
    });

  const findTransactionInfoByTransactionId = (transactionId) =>
    transactionModel.findOne({
      attributes: [
        'id',
        'organisationId',
        'origin',
        'direction',
        'executionStatus',
        'signingData',
        'accountId',
        'metadata',
        'feMetaData',
        'createdBy',
        'executedBy',
        'proposedBy',
        'initiatedBy',
        'createdAt',
        'transactionFee',
        'transactionHash',
        'submittedAt',
        'notes',
        'transactionType',
      ],
      where: { id: transactionId },
      include: [
        {
          model: transactionUserActionModel,
          attributes: ['signature', 'action'],
          include: { model: userModel, attributes: ['walletAddress', 'name', 'email', 'id'] },
        },
        { model: transactionOperationModel, attributes: ['type', 'details', 'metaInfo'] },
        { model: accountModel, attributes: ['networkId', 'accountAddress', 'nonce'] },
      ],
    });

  const findTransactionsByAccountId = (accountId) =>
    transactionModel.findAll({
      attributes: ['id', 'origin', 'direction', 'executionStatus', 'created_at', 'signingData', 'metadata'],
      order: [['created_at', 'DESC']],
      where: { accountId },
      include: [
        {
          model: transactionUserActionModel,
          attributes: ['signature', 'action'],
          include: { model: userModel, attributes: ['walletAddress', 'name', 'email'] },
        },
        { model: transactionOperationModel, attributes: ['type'] },
      ],
    });

  const findPastTransactionsByAccountId = (accountId, dateTime, organisationId) =>
    transactionModel.count({
      where: {
        accountId,
        organisationId,
        executionStatus: [TRANSACTION.EXECUTION_STATUS.CREATED, TRANSACTION.EXECUTION_STATUS.SUBMITTED],
        createdAt: {
          [Op.lt]: dateTime,
        },
      },
    });

  const getSubmittedTransaction = () =>
    transactionModel.findAll({
      attributes: ['transactionHash', 'id'],
      where: { executionStatus: 'SUBMITTED' },
      include: [
        {
          model: accountModel,
          attributes: ['networkId'],
        },
        {
          model: transactionHashLogModel,
          attributes: ['transactionHash'],
        },
      ],
    });

  const findAllIncomingOutgoingTransactions = (accountIds, startDate, endDate) =>
    transactionModel.findAll({
      attributes: ['id', 'accountId', 'direction'],
      where: {
        accountId: accountIds,
        executionStatus: TRANSACTION.EXECUTION_STATUS.SUCCESSFUL,
        direction: Object.values(TRANSACTION.DIRECTION),
        createdAt: { [Op.between]: [startDate, endDate] },
        transactionType: { [Op.ne]: TRANSACTION.ZAPPER.EXCHANGE },
      },
      include: [
        {
          model: transactionOperationModel,
          attributes: ['details'],
          where: { type: [TRANSACTION.OPERATIONS.ERC20_OUTGOING, TRANSACTION.OPERATIONS.ERC20_INCOMING] },
        },
        {
          model: accountModel,
          attributes: ['accountAddress', 'networkId'],
          required: true,
        },
      ],
    });

  const findTransactionOperationsInfoByTransactionHash = (transactionHash) =>
    transactionModel.findOne({
      attributes: ['id', 'metadata'],
      where: { transactionHash, origin: 'ZAPPER' },
      include: [
        {
          model: transactionOperationModel,
          attributes: ['id', 'type', 'details'],
          where: {
            'details.to': {
              [Op.eq]: '',
            },
          },
        },
      ],
    });

  return {
    create,
    findAllBy,
    update,
    findBy,
    findTransactionInfoByTransactionId,
    findTransactionsByAccountId,
    findNonSubmittedTransactionByAccountId,
    findAndCountAll,
    findPastTransactionsByAccountId,
    getSubmittedTransaction,
    findAllIncomingOutgoingTransactions,
    findTransactionOperationsInfoByTransactionHash,
    // updateByTransactionHash,
  };
});
