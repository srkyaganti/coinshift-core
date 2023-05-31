const { define } = require('src/containerHelper');
const { Op, IndexHints } = require('sequelize');

module.exports = define('transactionRepository', ({ sequelize, constants: { TRANSACTION, events }, eventService, date: moment }) => {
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

  const create = async (data) => {
    const response = await transactionModel.create(data);
    const eventName = `transaction-${events.DATABASE_EVENTS.HOOKS.AFTER_CREATE}`;
    await eventService.publishAppEvent(eventName, {
      model: `transaction`,
      id: data.id,
      hook: events.DATABASE_EVENTS.HOOKS.AFTER_CREATE,
    });
    return response;
  };

  const destroy = async ({ where }) => {
    const response = await transactionModel.destroy({ where });
    const eventName = `transaction-${events.DATABASE_EVENTS.HOOKS.AFTER_BULK_DESTROY}`;
    await eventService.publishAppEvent(eventName, {
      model: `transaction`,
      where,
      hook: events.DATABASE_EVENTS.HOOKS.AFTER_BULK_DESTROY,
    });
    return response;
  };

  const findAllBy = async (attributesArr, search, options = {}) =>
    transactionModel.findAll({
      attributes: attributesArr,
      where: search,
      ...options,
    });

  const findBy = async (attributesArr, search) =>
    transactionModel.findOne({
      attributes: attributesArr,
      where: search,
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

  const update = async (data, id) => {
    const response = await transactionModel.update(data, { where: { id }, hooks: true });
    const eventName = `transaction-${events.DATABASE_EVENTS.HOOKS.AFTER_UPDATE}`;
    await eventService.publishAppEvent(eventName, {
      model: `transaction`,
      id,
      hook: events.DATABASE_EVENTS.HOOKS.AFTER_UPDATE,
    });
    return response;
  };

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

  const findSuccessfulTransactionErc20OperationsForFilters = (filters) =>
    transactionModel.findAll({
      attributes: ['id', 'transactionHash'],
      where: {
        ...filters,
        executionStatus: TRANSACTION.EXECUTION_STATUS.SUCCESSFUL,
      },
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

  const getEnrichedERC20TransactionsByAccountIdDateRange = (accountId, startDate, endDate) => {
    const range = getMonthsAndYearInQuartersRange(startDate, endDate);

    return transactionModel.findAll({
      attributes: ['id', 'transactionHash', 'executedAt'],
      indexHints: [{ type: IndexHints.FORCE, values: ['transaction_account_id_executed_month_executed_year_index'] }],
      where: {
        accountId,
        executedYear: range.years[0],
        executedMonth: range.months,
        executionStatus: TRANSACTION.EXECUTION_STATUS.SUCCESSFUL,
      },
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
            },
          ],
        },
        // {
        //   model: transactionNotesModel,
        //   attributes: ['notes'],
        // },
      ],
    });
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
          attributes: ['type', 'details', 'metaInfo'],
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
        },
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
    destroy,
    findSuccessfulTransactionErc20OperationsForFilters,
    getEnrichedERC20TransactionsByAccountIdDateRange,
  };
});
