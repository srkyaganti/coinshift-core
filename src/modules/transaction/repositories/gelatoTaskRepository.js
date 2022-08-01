const { define } = require('src/containerHelper');

module.exports = define('gelatoTaskRepository', ({ sequelize }) => {
  const gelatoTaskModel = sequelize.gelato_task;

  const bulkCreate = async (data) => gelatoTaskModel.bulkCreate(data, { ignoreDuplicates: true });

  const update = (data, whereClause) => gelatoTaskModel.update(data, { where: whereClause });

  const bulkUpdate = (data) => gelatoTaskModel.bulkCreate(data, { updateOnDuplicate: ['isActive'] });

  const create = (body) => gelatoTaskModel.create(body);

  const findBy = async (attributesArr, search) => gelatoTaskModel.findOne({ attributes: attributesArr, where: search });

  const findAllBy = async (attributesArr, search) => gelatoTaskModel.findAll({ attributes: attributesArr, where: search });

  return { bulkCreate, findBy, update, findAllBy, create, bulkUpdate };
});
