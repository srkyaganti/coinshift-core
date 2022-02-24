const { define } = require('src/containerHelper');

module.exports = define('tagService', ({ tagRepository }) => {
  const createTags = (data, organisationId) => {
    const tags = [];
    data.forEach((tag) => {
      tags.push({ name: tag, organisationId });
    });
    tagRepository.bulkCreate(tags);
  };

  const getAllTags = async ({ organisationId }) => {
    const tagsInstances = await tagRepository.findAllBy(['name'], { organisationId });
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
