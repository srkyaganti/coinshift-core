const { define } = require('src/containerHelper');

module.exports = define('superTokenRepository', ({ sequelize }) => {
  const superTokenModel = sequelize.super_token;
  const networkTokenModel = sequelize.network_token;

  const create = (data) => superTokenModel.create(data);

  const bulkCreate = (data) => superTokenModel.bulkCreate(data, { ignoreDuplicates: true });

  const findAllBy = (attributesArr, search, options = {}) => {
    const query = {};
    if (attributesArr && attributesArr.length > 0) {
      query.attributes = attributesArr;
    }

    if (search && Object.keys(search).length > 0) {
      query.where = search;
    }

    return superTokenModel.findAll({ ...query, ...options });
  };

  const findAll = (attributesArr, filters) =>
    superTokenModel.findAll({
      attributes: attributesArr,
      where: filters,
    });

  const findBy = (attributesArr, search) =>
    superTokenModel.findOne({
      attributes: attributesArr,
      where: search,
    });

  const update = (data, uuid) =>
    superTokenModel.update(data, {
      where: { id: uuid },
    });

  const updateBy = (data, whereClause) =>
    superTokenModel.update(data, {
      where: whereClause,
    });

  const findByTokenAddressNetworkId = (tokenAddress, networkId) =>
    superTokenModel.findOne({
      attributes: ['address', 'name', 'symbol', 'decimal'],
      include: [{ model: networkTokenModel, where: { address: tokenAddress, networkId } }],
    });

  const findAllByTokenAddressesNetworkId = (tokenAddress, networkId) =>
    superTokenModel.findAll({
      attributes: ['address', 'name', 'symbol', 'decimal'],
      include: [{ model: networkTokenModel, where: { address: tokenAddress, networkId } }],
    });

  const findAllByNetworkId = (networkId, filters) =>
    superTokenModel.findAll({
      attributes: ['address', 'name', 'symbol', 'decimal'],
      where: filters,
      include: [{ model: networkTokenModel, attributes: ['id', 'name', 'symbol', 'decimal', 'address', 'logoUrl'], where: { networkId } }],
    });

  return {
    create,
    bulkCreate,
    findAllBy,
    update,
    findBy,
    findAll,
    updateBy,
    findByTokenAddressNetworkId,
    findAllByNetworkId,
    findAllByTokenAddressesNetworkId,
  };
});
