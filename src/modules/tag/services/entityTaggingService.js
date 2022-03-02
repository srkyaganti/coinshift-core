const { define } = require('src/containerHelper');

module.exports = define(
  'entityTaggingService',
  ({ entityTaggingRepository, tagService, contactService, CustomError, constants: { RUNTIME_ERROR, TAG_TYPES } }) => {
    const _validateResourceDef = async (entityId, entityType) => {
      let existingEntityId = '';
      switch (entityType) {
        case 'CONTACT': {
          const contact = await contactService.getContactById(entityId);
          existingEntityId = contact?.id;
          break;
        }
        default:
          break;
      }
      return existingEntityId === entityId;
    };

    const addResourceTagging = async (data) => {
      const { entityId, entityType, tags } = data;
      let isResourceValid = await _validateResourceDef(entityId, entityType);
      if (!isResourceValid) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Resource id is not valid');
      }
      const validTag = await tagService.getTagIdByNames(tags);
      isResourceValid = validTag.length === tags.length;
      if (!isResourceValid) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Tags are not valid');
      }
      const tagsArr = [];
      for (const tag of data.tags) {
        tagsArr.push({ entityId, entityType, tag });
      }
      await entityTaggingRepository.bulkCreate(tagsArr);
    };

    return {
      addResourceTagging,
    };
  }
);
