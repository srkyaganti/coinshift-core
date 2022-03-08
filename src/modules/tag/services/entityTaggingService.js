const { define } = require('src/containerHelper');

module.exports = define(
  'entityTaggingService',
  ({ entityTaggingRepository, tagService, resourceTaggingUtilService, CustomError, constants: { RUNTIME_ERROR, TAG_TYPES } }) => {
    const addResourceTagging = async (data) => {
      const { entityId, entityType, tags, validate } = data;
      if (validate) {
        let isResourceValid = await resourceTaggingUtilService.validateResourceDef(entityId, entityType);
        if (!isResourceValid) {
          throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Resource id is not valid');
        }
        const validTag = await tagService.getTagIdByNames(tags);
        isResourceValid = validTag.length === tags.length;
        if (!isResourceValid) {
          throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Tags are not valid');
        }
      }
      const tagsArr = [];
      for (const tag of data.tags) {
        tagsArr.push({ entityId, entityType, tag });
      }
      await entityTaggingRepository.bulkCreate(tagsArr);
    };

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

    const removeTag = async ({ entityId, entityType, tags }) => {
      const entityTagUpdateArr = [];
      const entityTags = await entityTaggingRepository.findAllBy(['id', 'entityId', 'entityType', 'tag', 'createdBy'], {
        entityId,
        entityType,
      });
      for (let entityTag of entityTags) {
        if (tags.includes(entityTag.tag)) {
          entityTag = entityTag.get({ plain: true });
          entityTagUpdateArr.push({ ...entityTag, isActive: false });
        }
      }
      console.log(entityTagUpdateArr);
      await entityTaggingRepository.bulkUpdate(entityTagUpdateArr, ['isActive']);
    };

    return {
      addResourceTagging,
      getResourceTagByEntityIds,
      removeTag,
    };
  }
);
