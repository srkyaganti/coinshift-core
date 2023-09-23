const { define } = require('src/containerHelper');

module.exports = define('transactionOperationMetadataRepository', ({ sequelize }) => {
  const transactionOperationMetadataModel = sequelize.transaction_operation_metadata;
  const transactionOperationModel = sequelize.transaction_operation;

  const bulkCreate = async (data) => {
    const transactions = Array.isArray(data) ? data : [data];
    return transactionOperationMetadataModel.bulkCreate(transactions, { ignoreDuplicates: true });
  };

  const findAllOperationsBy = async (transactionId) =>
    transactionOperationMetadataModel.findAll({
      attributes: ['transaction_operation_id', 'metadata'],
      include: [
        {
          model: transactionOperationModel,
          attributes: ['id'],
          where: { transactionId },
        },
      ],
    });

  const findBy = async (attributesArr, search) =>
    transactionOperationMetadataModel.findOne({
      attributes: attributesArr,
      where: search,
    });

  const bulkUpdate = async (data) => {
    const transactions = Array.isArray(data) ? data : [data];
    transactionOperationMetadataModel.bulkCreate(transactions, { updateOnDuplicate: ['organisationId'] });
  };

  const destroy = async ({ where }) => transactionOperationMetadataModel.destroy({ where });

  return {
    bulkCreate,
    findAllOperationsBy,
    bulkUpdate,
    findBy,
    destroy,
  };
});
