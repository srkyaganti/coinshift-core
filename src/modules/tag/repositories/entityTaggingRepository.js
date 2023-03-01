const { define } = require('src/containerHelper');

module.exports = define('entityTaggingRepository', ({ sequelize }) => {
  const entityTagModel = sequelize.entity_tag;
  const tagModel = sequelize.tag;

  const create = (data) => entityTagModel.create(data);

  const bulkCreate = (data) => entityTagModel.bulkCreate(data, { ignoreDuplicates: true });

  const bulkUpdate = (data, attributes) => entityTagModel.bulkCreate(data, { updateOnDuplicate: attributes });

  const findAllBy = (attributesArr, search) => entityTagModel.findAll({ attributes: attributesArr, where: search });

  const findAllWithTagsBy = (search) =>
    entityTagModel.findAll({
      attributes: ['entityId', 'tagId'],
      where: search,
      include: {
        where: { isActive: true },
        model: tagModel,
        attributes: ['id', 'name', 'colorCode'],
      },
    });

  const findAllByOrganisationIdEntityIdEntityType = ({ entityId, entityType, organisationId }) =>
    entityTagModel.findAll({
      attributes: ['entityId', 'tagId', 'id', 'isActive'],
      where: { isActive: true, entityId, entityType },
      include: {
        where: { organisationId },
        model: tagModel,
        attributes: ['id', 'name', 'colorCode'],
      },
    });

  const findAllByOrganisationIdEntityId = ({ ids, organisationId }) =>
    entityTagModel.findAll({
      attributes: ['entityId', 'tagId'],
      where: { isActive: true, entityId: ids },
      include: {
        where: { organisationId },
        model: tagModel,
        attributes: ['id', 'name', 'colorCode'],
      },
    });

  const findBy = (attributesArr, search) => entityTagModel.findOne({ attributes: attributesArr, where: search });

  const update = (data, resourceTagId) => entityTagModel.update(data, { where: { id: resourceTagId } });

  const updateByEntityIdEntityType = (data, entityId, entityType) => entityTagModel.update(data, { where: { entityId, entityType } });

  const destroy = ({ where }) => entityTagModel.destroy({ where });

  return {
    findAllByOrganisationIdEntityId,
    create,
    bulkCreate,
    findAllBy,
    update,
    findBy,
    bulkUpdate,
    findAllWithTagsBy,
    updateByEntityIdEntityType,
    findAllByOrganisationIdEntityIdEntityType,
    destroy,
  };
});
