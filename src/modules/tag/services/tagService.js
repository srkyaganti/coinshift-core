const { define } = require('src/containerHelper');

module.exports = define('tagService', ({ tagRepository }) => {
  const createTags = (data, organisationId) => {
    const { tags, entityType, colorCode } = data;
    const tagArr = [];
    tags.forEach((tag) => {
      tagArr.push({ name: tag, organisationId, entityType, colorCode });
    });
    return tagRepository.bulkCreate(tagArr);
  };

  const createTag = async (data, organisationId) => {
    data.name = data.tag;
    return tagRepository.create({ ...data, organisationId });
  };

  const getAllTags = async ({ organisationId, entityType }) => {
    const tagsInstances = await tagRepository.findAllBy(['id', 'name', 'colorCode'], { organisationId, entityType });
    return tagsInstances.map((tag) => {
      tag = tag.get({ plain: true });
      return {
        label: tag.name,
        value: tag.id,
        colorCode: tag.colorCode,
      };
    });
  };

  const getEntityTagIdByIds = async (entityType, ids) => {
    const tagsInstances = await tagRepository.findAllBy(['id'], { entityType, id: ids });
    return tagsInstances.map((tag) => tag.id);
  };

  const getTagByNameAndOrganisationId = async (entityType, tagName) => {
    const tagsInstances = await tagRepository.findAllBy(['id', 'name'], { entityType, name: tagName });
    return tagsInstances.map((tag) => ({ id: tag.id, name: tag.name }));
  };

  return {
    createTags,
    getAllTags,
    getEntityTagIdByIds,
    getTagByNameAndOrganisationId,
    createTag,
  };
});
