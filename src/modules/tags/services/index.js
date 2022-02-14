const { define } = require('src/containerHelper');

module.exports = define('tagService', ({ tagRepository }) => {
  const createTags = (data) => {
    const tags = [];
    data.forEach((tag) => {
      tags.push({ name: tag });
    });
    tagRepository.bulkCreate(tags);
  };

  const getAllTags = () => tagRepository.findAllBy(['name']);

  return {
    createTags,
    getAllTags,
  };
});
