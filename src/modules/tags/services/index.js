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
    const tagsInstance = await tagRepository.findAllBy(['name']);
    return tagsInstance.map((tag) => tag.name);
  };

  const getTagIdByName = async (tagName) => {
    const tagsInstance = await tagRepository.findBy(['id'], { name: tagName });
    return tagsInstance?.id;
  };

  return {
    createTags,
    getAllTags,
    getTagIdByName,
  };
});
