const { define } = require('src/containerHelper');

module.exports = define('resourceTaggingUtilService', ({ entityTaggingRepository }) => {
  const getResourceTagByEntityIds = async (ids) => {
    const tagsMap = new Map();
    const tags = await entityTaggingRepository.findAllBy(['entityId', 'tag'], { entityId: ids });
    for (const tag of tags) {
      if (tagsMap.has(tag.entityId)) {
        tagsMap.get(tag.entityId).push(tag.tag);
      } else {
        tagsMap.set(tag.entityId, [tag.tag]);
      }
    }
    return tagsMap;
  };

  return {
    getResourceTagByEntityIds,
  };
});
