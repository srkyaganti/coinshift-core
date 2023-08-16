const { define } = require('src/containerHelper');
const { Op, IndexHints } = require('sequelize');

module.exports = define('transactionRepository', ({ sequelize, CustomError, constants: { TRANSACTION, RUNTIME_ERROR }, date: moment }) => {
  const transactionModel = sequelize.transaction;
  const transactionUserActionModel = sequelize.transaction_user_action;
  const transactionOperationModel = sequelize.transaction_operation;
  const accountModel = sequelize.account;
  const streamPayOutModel = sequelize.stream_payout;
  const userModel = sequelize.user;
  const transactionHashLogModel = sequelize.transaction_hash_log;
  const transactionOperationMetadataModel = sequelize.transaction_operation_metadata;
  const entityTagModel = sequelize.entity_tag;
  const tagModel = sequelize.tag;

  const create = async (data) => transactionModel.create(data);

  const destroy = async ({ where }) => transactionModel.destroy({ where });

  const findAllBy = async (attributesArr, search, options = {}) =>
    transactionModel.findAll({
      attributes: attributesArr,
      where: search,
      ...options,
    });

  const findBy = async (attributesArr, search, options = {}) =>
    transactionModel.findOne({
      attributes: attributesArr,
      where: search,
      ...options,
    });

  const count = async (search) =>
    transactionModel.count({
      distinct: true,
      subQuery: false,
      where: search,
      include: [
        { model: transactionOperationModel, attributes: [] },
        { model: accountModel, attributes: [] },
        {
          model: entityTagModel,
          required: false,
          attributes: [],
          where: { entityType: 'TRANSACTION' },
          include: [
            {
              model: tagModel,
              attributes: [],
            },
          ],
        },
      ],
    });

  const findAndCountAll = async (attributesArr, search, orderBy, limit, offset, order) =>
    transactionModel.findAll({
      attributes: attributesArr,
      subQuery: false,
      where: search,
      order: [[orderBy, order]],
      group: ['id'],
      include: [
        { model: transactionOperationModel, attributes: [] },
        { model: accountModel, attributes: [] },
        {
          model: entityTagModel,
          required: false,
          attributes: [],
          where: { entityType: 'TRANSACTION' },
          include: [
            {
              model: tagModel,
              attributes: [],
            },
          ],
        },
      ],
      limit,
      offset,
    });

  const update = async (data, id) => transactionModel.update(data, { where: { id } });

  const findCreatedStreamTransactionByOrgId = (organisationId) =>
    transactionModel.findAll({
      where: {
        organisationId,
        transactionType: TRANSACTION.TRANSACTION_TYPES.STREAM_PAYOUT,
        executionStatus: TRANSACTION.EXECUTION_STATUS.CREATED,
      },
      attributes: ['transactionHash', 'id'],
      include: [
        {
          model: transactionOperationModel,
          attributes: ['type', 'details'],
        },
        { model: accountModel, attributes: ['networkId', 'accountAddress', 'nonce'] },
      ],
    });

  const getMonthsAndYearInQuartersRange = (start, end) => {
    // return months: [1, 2, 3], year: [2019]
    const months = [];
    const years = [];
    const startMoment = moment.momentify(start);
    const endMoment = moment.momentify(end);

    while (startMoment.isSameOrBefore(endMoment)) {
      months.push(startMoment.month() + 1);
      years.push(startMoment.year());
      startMoment.add(1, 'month');
    }

    return { months: [...new Set(months)], years: [...new Set(years)] };
  };

  const getEnrichedERC20TransactionsByAccountIdDateRange = (organisationId, accountId, startDate, endDate) => {
    const range = getMonthsAndYearInQuartersRange(startDate, endDate);
    try {
      return transactionModel.findAll({
        attributes: ['id', 'transactionHash', 'executedAt'],
        indexHints: [{ type: IndexHints.FORCE, values: ['transaction_account_id_executed_month_executed_year_index'] }],
        where: {
          accountId,
          executedYear: range.years[0],
          executedMonth: range.months,
          executionStatus: TRANSACTION.EXECUTION_STATUS.SUCCESSFUL,
        },
        order: [['executedAt', 'ASC']],
        subQuery: false,
        include: [
          {
            model: transactionOperationModel,
            attributes: ['id', 'type', 'details'],
            where: {
              type: [TRANSACTION.OPERATIONS.ERC20_OUTGOING, TRANSACTION.OPERATIONS.ERC20_INCOMING],
            },
          },
          {
            model: accountModel,
            attributes: ['networkId', 'accountAddress'],
          },
          {
            model: entityTagModel,
            attributes: ['tagId'],
            include: [
              {
                model: tagModel,
                attributes: ['name'],
                where: {
                  organisationId,
                },
              },
            ],
          },
          // {
          //   model: transactionNotesModel,
          //   attributes: ['notes'],
          // },
        ],
      });
    } catch (err) {
      throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Something went wrong');
    }
  };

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
        'executedAt',
        'proposedAt',
      ],
      where: { id: transactionId },
      include: [
        {
          model: transactionUserActionModel,
          attributes: ['signature', 'action', 'createdAt', 'updatedAt'],
          include: { model: userModel, attributes: ['walletAddress', 'name', 'email', 'id'] },
        },
        {
          model: transactionOperationModel,
          attributes: ['type', 'details', 'metaInfo', 'transactionOperationId'],
          include: [
            {
              required: false,
              model: streamPayOutModel,
              attributes: ['startStreamTimeStamp', 'streamedAmount', 'currentStreamedAmount', 'isActive'],
            },
            {
              required: false,
              model: transactionOperationMetadataModel,
              attributes: ['metadata', 'organisationId'],
            },
          ],
          order: [['transaction_operation_id', 'ASC']],
        },
        { model: accountModel, attributes: ['networkId', 'accountAddress', 'nonce', 'name'] },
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

  const findPastTransactionsByAccountId = (accountId, dateTime) =>
    transactionModel.count({
      where: {
        accountId,
        // organisationId,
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

  const findEntityId = (attrSearch) =>
    transactionModel.findAndCountAll({
      attributes: ['transactionHash', 'id'],
      where: attrSearch,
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

  const findAccountIdOrgIdByAccountAddress = (accountAddress, tokenAddress) =>
    transactionModel.findOne({
      subQuery: false,
      attributes: ['id', 'accountId', 'organisationId'],
      required: true,
      where: {
        executionStatus: TRANSACTION.EXECUTION_STATUS.SUCCESSFUL,
        origin: { [Op.eq]: TRANSACTION.ORIGIN.COINSHIFT_CORE },
      },
      include: [
        {
          model: transactionOperationModel,
          attributes: ['id'],
          required: true,
          include: [
            {
              model: streamPayOutModel,
              attributes: ['id'],
              required: true,
              where: { tokenAddress, isActive: true },
            },
          ],
        },
        {
          model: accountModel,
          attributes: ['accountAddress', 'networkId'],
          where: { accountAddress },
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

  const findLatestPendingNonceByOrganisationId = async (accountId, organisationId) => {
    const transactions = await transactionModel.findAll({
      attributes: ['metadata'],
      where: {
        [Op.or]: [
          {
            accountId,
            organisationId,
            executionStatus: [TRANSACTION.EXECUTION_STATUS.CREATED, TRANSACTION.EXECUTION_STATUS.SUBMITTED],
          },
          {
            accountId,
            origin: [TRANSACTION.ORIGIN.GNOSIS_API],
            executionStatus: [TRANSACTION.EXECUTION_STATUS.CREATED, TRANSACTION.EXECUTION_STATUS.SUBMITTED],
          },
        ],
      },
    });

    if (transactions.length === 0) {
      return -1;
    }

    return Math.max(...transactions.map((transaction) => transaction?.metadata?.input?.[TRANSACTION.USER_ACTION_STATUS.APPROVE]?.nonce || -1));
  };
  const findTransactionByTransactionHashNetworkIdOrigin = (transactionHash, networkId, origin) =>
    transactionModel.findOne({
      attributes: ['id'],
      where: { transactionHash, origin },
      subQuery: false,
      include: [
        {
          model: accountModel,
          attributes: ['id'],
          where: { networkId },
          required: true,
        },
        {
          model: transactionOperationModel,
          attributes: ['id', 'type', 'details'],
          required: false,
          include: {
            model: transactionOperationMetadataModel,
            attributes: ['id'],
          },
        },
      ],
    });

  const findTransactionByTransactionHashNetworkId = (transactionHash, networkId) =>
    transactionModel.findOne({
      attributes: ['id'],
      where: { transactionHash },
      include: [
        {
          model: accountModel,
          attributes: ['id'],
          where: { networkId },
          required: true,
        },
        {
          model: transactionOperationModel,
          attributes: ['id', 'type', 'details'],
          required: false,
          include: {
            model: transactionOperationMetadataModel,
            attributes: ['id'],
          },
        },
      ],
    });

  const getTranasactionsForAccountIdNonce = ({ accountId, nonce }) =>
    transactionModel.findAll({
      where: {
        accountId,
        'metadata.input.APPROVE.nonce': nonce,
      },
    });

  const findTransactionByTransactionHashNetworkIdAndSubTxId = (transactionHash, networkId, accountAddress, subTransactionId) =>
    transactionModel.findOne({
      // todo: add all fields
      attributes: [
        'id',
        'organisationId',
        'accountId',
        'transactionHash',
        'subTransactionId',
        'origin',
        'executionPlatform',
        'direction',
        'executionStatus',
        'transactionFee',
        'transactionFeeUsd',
        'metadata',
        'signingData',
        'proposedBy',
        'proposedAt',
        'initiatedBy',
        'initiatedAt',
        'createdAt',
        'createdBy',
        'executedAt',
        'executedMonth',
        'executedYear',
        'executedBy',
        'submittedAt',
        'feMetaData',
        'transactionType',
      ],
      where: { transactionHash, subTransactionId },
      include: [
        {
          model: accountModel,
          attributes: ['id'],
          where: { networkId, accountAddress },
          required: true,
        },
        {
          model: transactionOperationModel,
          attributes: ['id', 'type', 'details'],
          required: true,
          include: {
            model: transactionOperationMetadataModel,
            attributes: ['id'],
            required: true,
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
    findAndCountAll,
    findPastTransactionsByAccountId,
    getSubmittedTransaction,
    findAllIncomingOutgoingTransactions,
    findAccountIdOrgIdByAccountAddress,
    findTransactionOperationsInfoByTransactionHash,
    findEntityId,
    count,
    findCreatedStreamTransactionByOrgId,
    findLatestPendingNonceByOrganisationId,
    findTransactionByTransactionHashNetworkIdOrigin,
    findTransactionByTransactionHashNetworkId,
    findTransactionByTransactionHashNetworkIdAndSubTxId,
    destroy,
    getTranasactionsForAccountIdNonce,
    getEnrichedERC20TransactionsByAccountIdDateRange,
  };
});
