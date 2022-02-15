const { define } = require('src/containerHelper');

module.exports = define('resourceTaggingUtilService', ({ resourceTaggingRepository }) => {
  const getResourceTagByResourceIds = async (ids) => {
    const tagsMap = new Map();
    const tags = await resourceTaggingRepository.findAllBy(['resourceId', 'tag'], { resourceId: ids });
    for (const tag of tags) {
      if (tagsMap.has(tag.resourceId)) {
        tagsMap.get(tag.resourceId).push(tag.tag);
      } else {
        tagsMap.set(tag.resourceId, [tag.tag]);
      }
    }
    return tagsMap;
  };

  return {
    getResourceTagByResourceIds,
  };
});
