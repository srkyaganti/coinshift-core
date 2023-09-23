const { define } = require('src/containerHelper');

module.exports = define('transactionOperationRepository', ({ sequelize }) => {
  const operationsModel = sequelize.transaction_operation;
  const streamPayoutModel = sequelize.stream_payout;
  const transactionOperationMetadataModel = sequelize.transaction_operation_metadata;

  const create = async (data) => operationsModel.create(data);

  const bulkCreate = async (data) => {
    const transactions = Array.isArray(data) ? data : [data];
    return operationsModel.bulkCreate(transactions, { ignoreDuplicates: true });
  };

  const bulkCreateWithStream = (data) =>
    operationsModel.bulkCreate(data, {
      include: { model: streamPayoutModel, ignoreDuplicates: true },
      ignoreDuplicates: true,
    });

  const bulkCreateWithOperationMetadata = (data) =>
    operationsModel.bulkCreate(data, {
      include: { model: transactionOperationMetadataModel, ignoreDuplicates: true },
      ignoreDuplicates: true,
    });

  const findAllBy = async (attributesArr, search, options = {}) =>
    operationsModel.findAll({
      attributes: attributesArr,
      where: search,
      order: [['transaction_operation_id', 'ASC']],
      ...options,
    });

  const findAllByWithoutPagination = async (attributesArr, search) =>
    operationsModel.findAll({
      attributes: attributesArr,
      where: search,
      include: [
        {
          model: sequelize.transaction,
          attributes: ['id'],
        },
      ],
      order: [['transaction_operation_id', 'ASC']],
    });

  const findBy = async (attributesArr, search) =>
    operationsModel.findOne({
      attributes: attributesArr,
      where: search,
      order: [['transaction_operation_id', 'ASC']],
    });

  const bulkUpdate = async (data) => {
    const transactions = Array.isArray(data) ? data : [data];
    operationsModel.bulkCreate(transactions, { updateOnDuplicate: ['id'] });
  };

  const update = async (data, id) => operationsModel.update(data, { where: { id } });

  const deleteByTransactionId = (id) => operationsModel.destroy({ where: { transactionId: id } });

  return {
    create,
    bulkCreate,
    findAllBy,
    update,
    bulkUpdate,
    findBy,
    findAllByWithoutPagination,
    bulkCreateWithStream,
    bulkCreateWithOperationMetadata,
    deleteByTransactionId,
  };
});
