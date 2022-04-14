const { define } = require('src/containerHelper');

module.exports = define('networkTokenRepository', ({ sequelize }) => {
  const networkTokenModel = sequelize.network_token;

  const create = (data) => networkTokenModel.create(data);

  const bulkCreate = (data) => networkTokenModel.bulkCreate(data, { ignoreDuplicates: true });

  const bulkUpdate = (data) =>
    networkTokenModel.bulkCreate(data, {
      fields: [
        'id',
        'networkId',
        'name',
        'symbol',
        'address',
        'source',
        'sourceId',
        'logoUrl',
        'decimal',
        'networkType',
        'decimal',
        'isActive',
        'created_at',
        'updated_at',
      ],
      updateOnDuplicates: ['isActive'],
    });

  const findAllBy = (attributesArr, search, options = {}) =>
    networkTokenModel.findAll({
      attributes: attributesArr,
      where: search,
      ...options,
    });

  const findAll = (attributesArr, filters) =>
    networkTokenModel.findAll({
      attributes: attributesArr,
      where: filters,
    });

  const findBy = (attributesArr, search) =>
    networkTokenModel.findOne({
      attributes: attributesArr,
      where: search,
    });

  const update = (data, uuid) =>
    networkTokenModel.update(data, {
      where: { id: uuid },
    });

  const updateBy = (data, whereClause) =>
    networkTokenModel.update(data, {
      where: whereClause,
    });

  return {
    create,
    bulkCreate,
    findAllBy,
    update,
    findBy,
    findAll,
    updateBy,
    bulkUpdate,
  };
});
