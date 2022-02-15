const { define } = require('src/containerHelper');

module.exports = define(
  'entityTaggingService',
  ({ entityTaggingRepository, tagService, contactService, CustomError, constants: { RUNTIME_ERROR } }) => {
    const _validateResourceDef = async (entityId, entityType) => {
      let existingEntityId = '';
      switch (entityType) {
        case 'contact': {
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
      const { entityId, entityType, tag } = data;
      const isResourceValid = await _validateResourceDef(entityId, entityType);
      if (!isResourceValid) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Resource id is not valid');
      }
      const validTag = await tagService.getTagIdByName(tag);
      if (validTag?.id) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Tag is not valid');
      }
      await entityTaggingRepository.create(data);
    };

    return {
      addResourceTagging,
    };
  }
);
