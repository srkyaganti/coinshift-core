const { define } = require('src/containerHelper');

module.exports = define('tagService', ({ tagRepository }) => {
  const createTags = (data, organizationId) => {
    const tags = [];
    data.forEach((tag) => {
      tags.push({ name: tag, organizationId });
    });
    tagRepository.bulkCreate(tags);
  };

  const getAllTags = async ({ organizationId }) => {
    const tagsInstances = await tagRepository.findAllBy(['name'], { organizationId });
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
