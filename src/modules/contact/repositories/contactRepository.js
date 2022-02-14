const { define } = require('src/containerHelper');

module.exports = define('contactRepository', ({ sequelize }) => {
  const contactModel = sequelize.contact;

  const create = (data) => contactModel.create(data);

  const bulkCreate = (data) => contactModel.bulkCreate(data, { ignoreDuplicates: true });

  const findAllBy = (attributesArr, search, options = {}) => contactModel.findAll({ attributes: attributesArr, where: search, ...options });

  const findBy = (attributesArr, search) => contactModel.findOne({ attributes: attributesArr, where: search });

  const update = (data, contactId) => contactModel.update(data, { where: { id: contactId } });

  return { create, bulkCreate, findAllBy, update, findBy };
});
