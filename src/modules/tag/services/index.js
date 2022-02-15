const { define } = require('src/containerHelper');

module.exports = define('tagService', ({ tagRepository }) => {
  const createTags = (data) => {
    const tags = [];
    data.forEach((tag) => {
      tags.push({ name: tag });
    });
    tagRepository.bulkCreate(tags);
  };

  const getAllTags = async () => {
    const tagsInstances = await tagRepository.findAllBy(['name']);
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
