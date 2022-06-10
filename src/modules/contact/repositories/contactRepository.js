const { define } = require('src/containerHelper');

module.exports = define('contactRepository', ({ sequelize }) => {
  const contactModel = sequelize.contact;

  const create = (data) => contactModel.create(data);

  const bulkCreate = (data) => contactModel.bulkCreate(data, { ignoreDuplicates: true });

  const bulkIsActiveUpdate = (data) => contactModel.bulkCreate(data, { updateOnDuplicate: ['isActive'] });

  const bulkUpdate = (data) => contactModel.bulkCreate(data, { updateOnDuplicate: ['isActive', 'email', 'name'] });

  const findAllBy = (attributesArr, search) => contactModel.findAll({ attributes: attributesArr, where: search });

  const findAndCountAll = (attributesArr, search) =>
    contactModel.findAndCountAll({ attributes: attributesArr, where: search, order: [['createdAt', 'desc']] });

  const findBy = (attributesArr, search) => contactModel.findOne({ attributes: attributesArr, where: search });

  const update = (data, contactId) => contactModel.update(data, { where: { id: contactId } });

  return { create, bulkCreate, findAllBy, update, findBy, findAndCountAll, bulkUpdate, bulkIsActiveUpdate };
});
