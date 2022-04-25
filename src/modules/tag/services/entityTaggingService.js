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

    const getTagsListForMapping = async (entityId, entityType, tagIds) => {
      const allMappedTags = await entityTaggingRepository.findAllBy(['id', 'tagId', 'isActive'], { entityId, entityType, isActive: 1 });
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

    const addResourceTagging = async (data) => {
      const { entityId, entityType, tagNames, validate, organisationId } = data;
      let { tagIds } = data;
      !tagIds && (tagIds = []);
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
        let createdTags = await tagService.getTagByNameAndOrganisationId(entityType, tagNames);
        const alreadyCreatedTagNames = [];
        for (const createdTag of createdTags) {
          if (tagNames.includes(createdTag.name)) {
            alreadyCreatedTagNames.push(createdTag.name);
            tagIds.push(createdTag.id);
          }
        }
        const leftOutTagNames = difference(tagNames, alreadyCreatedTagNames);
        if (leftOutTagNames.length) {
          createdTags = await tagService.createTags({ entityType, tags: leftOutTagNames }, organisationId);
          const ids = createdTags.map((createdTag) => createdTag.id);
          tagIds.push(...ids);
        }
      }
      const tagsArr = [];
      // find all mapped TagIds and the make inactive all those Id which are not there in the tagIds array
      // the below commented code can remove lines 80 -88
      // const tagMappingObject = await getTagsListForMapping(entityId, entityType, tagIds);
      // if (tagMappingObject && tagMappingObject.addedTags && tagMappingObject.addedTags.length) {
      //   await entityTaggingRepository.bulkCreate(tagsArr);
      // }
      // if (tagMappingObject && tagMappingObject.deletedTags && tagMappingObject.deletedTags.length) {
      //   await removeTag({ entityId, entityType, tagIds: tagMappingObject.deletedTags });
      // }
      for (const tagId of tagIds) {
        tagsArr.push({ entityId, entityType, tagId });
      }
      if (tagsArr.length) {
        await entityTaggingRepository.bulkCreate(tagsArr);
        await Promise.all(
          tagsArr.map((tags) => entityTaggingRepository.updateByEntityIdEntityType({ isActive: true }, tags.entityId, tags.entityType))
        );
      }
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

    const addResourceTaggingNew = async (entityId, entityType, tagIds) => {
      const tagMappingObject = await getTagsListForMapping(entityId, entityType, tagIds);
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
      if (tagMappingObject && tagMappingObject.deletedTags.tagIds && tagMappingObject.deletedTags.tagIds.length) {
        await removeTag({ entityId, entityType, tagIds: tagMappingObject.deletedTags.tagIds });
      }
    };

    return {
      addResourceTagging,
      getResourceTagByEntityIds,
      removeTag,
      addResourceTaggingNew,
    };
  }
);
