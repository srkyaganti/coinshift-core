const { define } = require('src/containerHelper');

module.exports = define('resourceTaggingRepository', ({ sequelize }) => {
  const resourceTagModel = sequelize.resource_tag;

  const create = (data) => resourceTagModel.create(data);

  const bulkCreate = (data) => resourceTagModel.bulkCreate(data, { ignoreDuplicates: true });

  const findAllBy = (attributesArr, search) => resourceTagModel.findAll({ attributes: attributesArr, where: search });

  const findBy = (attributesArr, search) => resourceTagModel.findOne({ attributes: attributesArr, where: search });

  const update = (data, resourceTagId) => resourceTagModel.update(data, { where: { id: resourceTagId } });

  return { create, bulkCreate, findAllBy, update, findBy };
});
