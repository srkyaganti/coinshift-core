const { difference } = require('ramda');
const { define } = require('src/containerHelper');

module.exports = define(
  'entityTaggingService',
  ({
    entityTaggingRepository,
    transactionDecorator: { transaction },
    tagService,
    resourceTaggingUtilService,
    CustomError,
    constants: { RUNTIME_ERROR },
    logger,
  }) => {
    const removeTag = async ({ entityId, entityType, tagIds }) => {
      const entityTagUpdateArr = [];
      const entityTags = await entityTaggingRepository.findAllBy(['id', 'entityId', 'entityType', 'tagId', 'createdBy'], {
        entityId,
        entityType,
      });
      for (let entityTag of entityTags) {
        if (tagIds.includes(entityTag.tagId)) {
          entityTag = entityTag.get({ plain: true });
          entityTagUpdateArr.push({ ...entityTag, isActive: false });
        }
      }
      await entityTaggingRepository.bulkUpdate(entityTagUpdateArr, ['isActive']);
    };

    const getTagsListForMapping = async (entityId, entityType, tagIds, organisationId) => {
      const allMappedTags = await entityTaggingRepository.findAllByOrganisationIdEntityIdEntityType({ entityId, entityType, organisationId });
      let allMappedTagsIds = [];
      if (allMappedTags && allMappedTags.length) {
        allMappedTagsIds = allMappedTags.map((mappedTag) => mappedTag.tagId);
      }
      const deletedTagIds = difference(allMappedTagsIds, tagIds);
      const addedTagIds = difference(tagIds, allMappedTagsIds);
      const deletedTags = { entityId, entityType, tagIds: deletedTagIds };
      const addedTags = { entityId, entityType, tagIds: addedTagIds };
      const result = {
        deletedTags,
        addedTags,
      };
      return result;
    };

    const addResourceTaggingByIds = async (entityId, entityType, tagIds, organisationId, isV1Migration) => {
      const tagMappingObject = await getTagsListForMapping(entityId, entityType, tagIds, organisationId);
      if (tagMappingObject && tagMappingObject.addedTags.tagIds && tagMappingObject.addedTags.tagIds.length) {
        const tagsToBeMapped = [];
        for (const item of tagMappingObject.addedTags.tagIds) {
          tagsToBeMapped.push({ entityId, entityType, tagId: item, isActive: true });
        }
        await transaction(async () => {
          await entityTaggingRepository.bulkCreate(tagsToBeMapped);
          await entityTaggingRepository.bulkUpdate(tagsToBeMapped, ['isActive']);
        })();
      }
      if (!isV1Migration && tagMappingObject && tagMappingObject.deletedTags.tagIds && tagMappingObject.deletedTags.tagIds.length) {
        await removeTag({ entityId, entityType, tagIds: tagMappingObject.deletedTags.tagIds });
      }
    };

    const addResourceTagging = async (data) => {
      const { entityId, entityType, tagNames, validate, organisationId, isV1Migration } = data;
      let { tagIds } = data;
      !tagIds && (tagIds = []);
      const actualTagNameMap = new Map();
      if (validate) {
        let isResourceValid = await resourceTaggingUtilService.validateResourceDef(entityId, entityType);
        if (!isResourceValid) {
          throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Resource id is not valid');
        }
        const validTagIds = await tagService.getEntityTagIdByIds(entityType, tagIds);
        isResourceValid = validTagIds.length === tagIds.length;
        if (!isResourceValid) {
          throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Tags are not valid');
        }
      }
      if (!!tagNames && Array.isArray(tagNames) && tagNames.length) {
        const tagNamesUpperCase = [];
        for (const tagName of tagNames) {
          actualTagNameMap.set(tagName.toUpperCase(), tagName);
          tagNamesUpperCase.push(tagName.toUpperCase());
        }
        let createdTags = await tagService.getTagByNameAndOrganisationId(entityType, organisationId, tagNamesUpperCase);
        const alreadyCreatedTagNames = [];
        for (const createdTag of createdTags) {
          if (tagNamesUpperCase.includes(createdTag.alias)) {
            alreadyCreatedTagNames.push(createdTag.alias);
            tagIds.push(createdTag.id);
          }
        }
        const leftOutTagNames = difference(tagNamesUpperCase, alreadyCreatedTagNames);
        logger.info(
          `tagNamesUpperCase :: ${JSON.stringify(tagNamesUpperCase)} and alreadyCreatedTagNames :: ${JSON.stringify(
            alreadyCreatedTagNames
          )} and leftOutTagNames :: ${JSON.stringify(leftOutTagNames)}`
        );
        if (leftOutTagNames.length) {
          createdTags = await tagService.createTags({ entityType, tags: leftOutTagNames, actualTagNameMap }, organisationId);
          const ids = createdTags.map((createdTag) => createdTag.id);
          tagIds.push(...ids);
        }
      }
      addResourceTaggingByIds(entityId, entityType, tagIds, organisationId, isV1Migration);
    };

    const getResourceTagByEntityIds = async (ids) => {
      const tagsMap = new Map();
      const entityTags = await entityTaggingRepository.findAllWithTagsBy({ entityId: ids, isActive: true });
      for (let entityTag of entityTags) {
        entityTag = entityTag.get({ plain: true });
        if (entityTag.tag) {
          const tagObj = {
            label: entityTag.tag.name,
            value: entityTag.tag.id,
            colorCode: entityTag.tag.colorCode,
          };
          tagsMap.has(entityTag.entityId) ? tagsMap.get(entityTag.entityId).push(tagObj) : tagsMap.set(entityTag.entityId, [tagObj]);
        }
      }
      return tagsMap;
    };

    const getResourceTagByEntityIdsOrganisationId = async ({ ids, organisationId }) => {
      const tagsMap = new Map();
      const entityTags = await entityTaggingRepository.findAllByOrganisationIdEntityId({ ids, organisationId });
      for (let entityTag of entityTags) {
        entityTag = entityTag.get({ plain: true });
        if (entityTag.tag) {
          const tagObj = {
            label: entityTag.tag.name,
            value: entityTag.tag.id,
            colorCode: entityTag.tag.colorCode,
          };
          tagsMap.has(entityTag.entityId) ? tagsMap.get(entityTag.entityId).push(tagObj) : tagsMap.set(entityTag.entityId, [tagObj]);
        }
      }
      return tagsMap;
    };

    return {
      addResourceTagging,
      getResourceTagByEntityIds,
      removeTag,
      addResourceTaggingByIds,
      getResourceTagByEntityIdsOrganisationId,
    };
  }
);
