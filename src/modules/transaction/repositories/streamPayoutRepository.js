const { define } = require('src/containerHelper');

module.exports = define('streamPayoutRepository', ({ sequelize }) => {
  const streamPayoutModel = sequelize.stream_payout;
  const transactionOperationModel = sequelize.transaction_operation;
  const transactionModel = sequelize.transaction;

  const bulkCreate = async (data) => streamPayoutModel.bulkCreate(data, { ignoreDuplicated: true });

  const update = (data, whereClause) => streamPayoutModel.update(data, { where: whereClause });

  const create = (body) => streamPayoutModel.create(body);

  const findBy = async (attributesArr, search) => streamPayoutModel.findOne({ attributes: attributesArr, where: search });

  const findLatestBy = async (attributesArr, search) =>
    streamPayoutModel.findOne({
      attributes: attributesArr,
      where: search,
      order: [['createdAt', 'desc']],
      include: { model: transactionOperationModel, attributes: ['details'] },
    });

  const findLatestByStartStreamTimestamp = async (attributesArr, search) =>
    streamPayoutModel.findOne({
      attributes: attributesArr,
      where: search,
      order: [['startStreamTimeStamp', 'desc']],
      include: { model: transactionOperationModel, attributes: ['details'] },
      group: ['sender', 'receiver', 'token'],
    });

  const findAllBy = async (attributesArr, search) => streamPayoutModel.findAll({ attributes: attributesArr, where: search });

  const findAllStreams = async (conditions) =>
    streamPayoutModel.findAll({
      attributes: ['id', 'streamedAmount', 'sender', 'tokenAddress', 'receiver', 'createdAt', 'startStreamTimeStamp'],
      where: conditions,
      required: true,
      include: {
        model: transactionOperationModel,
        attributes: ['details', 'metaInfo'],
        required: true,
        include: [
          {
            model: transactionModel,
            required: true,
            attributes: [
              'id',
              'feMetaData',
              'createdAt',
              'createdBy',
              'executedAt',
              'executedBy',
              'executionStatus',
              'transactionFee',
              'transactionHash',
              'origin',
              'organisationId',
            ],
          },
        ],
      },
    });

  const deleteByTransactionOperationId = (id) => streamPayoutModel.destroy({ where: { transactionOperationId: id } });

  return {
    bulkCreate,
    findBy,
    update,
    findAllBy,
    findLatestBy,
    create,
    findAllStreams,
    findLatestByStartStreamTimestamp,
    deleteByTransactionOperationId,
  };
});
