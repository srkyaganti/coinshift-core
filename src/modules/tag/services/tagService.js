const { define } = require('src/containerHelper');

module.exports = define('tagService', ({ tagRepository }) => {
  const createTags = (data, organisationId) => {
    const { tags, entityType } = data;
    const tagArr = [];
    tags.forEach((tag) => {
      tagArr.push({ name: tag, organisationId, entityType });
    });
    tagRepository.bulkCreate(tagArr);
  };

  const getAllTags = async ({ organisationId, entityType }) => {
    const tagsInstances = await tagRepository.findAllBy(['name'], { organisationId, entityType });
    return tagsInstances.map((tag) => tag.name);
  };

  const getTagIdByNames = async (tagNames) => {
    const tagsInstances = await tagRepository.findAllBy(['id'], { name: tagNames });
    return tagsInstances.map((tag) => tag.id);
  };

  return {
    createTags,
    getAllTags,
    getTagIdByNames,
  };
});
