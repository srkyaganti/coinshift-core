const { define } = require('src/containerHelper');

module.exports = define('tagRepository', ({ sequelize }) => {
  const tagModel = sequelize.tag;

  const create = (data) => tagModel.create(data);

  const bulkCreate = (data) => tagModel.bulkCreate(data, { ignoreDuplicates: true });

  const findAllBy = (attributesArr, search) => tagModel.findAll({ attributes: attributesArr, where: search });

  const findBy = (attributesArr, search) => tagModel.findOne({ attributes: attributesArr, where: search });

  const update = (data, contactId) => tagModel.update(data, { where: { id: contactId } });

  return { create, bulkCreate, findAllBy, update, findBy };
});
