const { define } = require('src/containerHelper');

module.exports = define('networkTokenRepository', ({ sequelize }) => {
  const networkTokenModel = sequelize.network_token;

  const create = (data) => networkTokenModel.create(data);

  const bulkCreate = (data) => networkTokenModel.bulkCreate(data, { ignoreDuplicates: true });

  const bulkUpsert = (data) =>
    networkTokenModel.bulkCreate(data, {
      updateOnDuplicate: [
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
        'priceSource',
        'priceSourceId',
        'created_at',
        'updated_at',
      ],
    });

  const bulkUpdate = (data) =>
    networkTokenModel.bulkCreate(data, {
      updateOnDuplicate: [
        'networkId',
        'name',
        'symbol',
        'address',
        'source',
        'sourceId',
        'logoUrl',
        'decimal',
        'isActive',
        'networkType',
        'decimal',
        'priceSource',
        'priceSourceId',
        'created_at',
        'updated_at',
      ],
    });

  const findAllBy = (attributesArr, search = {}, options = {}) => {
    const query = {};
    if (attributesArr && attributesArr.length > 0) {
      query.attributes = attributesArr;
    }

    if (search && Object.keys(search).length > 0) {
      query.where = search;
    }

    return networkTokenModel.findAll({ ...query, ...options });
  };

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
    bulkUpsert,
  };
});
