const { define } = require('src/containerHelper');

module.exports = define(
  'resourceTaggingService',
  ({ resourceTaggingRepository, tagService, contactService, CustomError, constants: { RUNTIME_ERROR } }) => {
    const _validateResourceDef = async (resourceId, resourceType) => {
      let existingResourceId = '';
      switch (resourceType) {
        case 'contact': {
          const contact = await contactService.getContactById(resourceId);
          existingResourceId = contact?.id;
          break;
        }
        default:
          break;
      }
      return existingResourceId === resourceId;
    };

    const addResourceTagging = async (data) => {
      const { resourceId, resourceType, tag } = data;
      const isResourceValid = await _validateResourceDef(resourceId, resourceType);
      if (!isResourceValid) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Resource id is not valid');
      }
      const validTag = await tagService.getTagIdByName(tag);
      if (validTag?.id) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Tag is not valid');
      }
      await resourceTaggingRepository.create(data);
    };

    return {
      addResourceTagging,
    };
  }
);
