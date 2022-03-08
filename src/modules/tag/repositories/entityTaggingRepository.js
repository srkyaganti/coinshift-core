const { define } = require('src/containerHelper');

module.exports = define('entityTaggingRepository', ({ sequelize }) => {
  const entityTagModel = sequelize.entity_tag;

  const create = (data) => entityTagModel.create(data);

  const bulkCreate = (data) => entityTagModel.bulkCreate(data, { ignoreDuplicates: true });

  const bulkUpdate = (data, attributes) => entityTagModel.bulkCreate(data, { updateOnDuplicate: attributes });

  const findAllBy = (attributesArr, search) => entityTagModel.findAll({ attributes: attributesArr, where: search });

  const findBy = (attributesArr, search) => entityTagModel.findOne({ attributes: attributesArr, where: search });

  const update = (data, resourceTagId) => entityTagModel.update(data, { where: { id: resourceTagId } });

  return { create, bulkCreate, findAllBy, update, findBy, bulkUpdate };
});
