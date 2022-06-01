const { define } = require('src/containerHelper');

module.exports = define(
  'tagService',
  ({ tagRepository, CustomError, constants: { TAG_ALREADY_EXIST, BLANK_TAG_NAME, RUNTIME_ERROR, TAG_STATUS_ENUM } }) => {
    const createTags = (data, organisationId) => {
      const { tags, entityType, colorCode, actualTagNameMap } = data;
      const tagArr = [];
      tags.forEach((tag) => {
        if (actualTagNameMap) {
          tag = actualTagNameMap.get(tag);
        }
        tagArr.push({ name: tag, alias: tag.toUpperCase(), organisationId, entityType, colorCode });
      });
      return tagRepository.bulkCreate(tagArr);
    };

    const createTag = async (data, organisationId) => {
      if (!data.tag) {
        throw new CustomError(BLANK_TAG_NAME.code, BLANK_TAG_NAME.status, 'Blank tag name not allowed');
      }
      data.name = data.tag;
      data.alias = data.tag.toUpperCase();
      try {
        const result = await tagRepository.create({ ...data, organisationId });
        return result;
      } catch (err) {
        const message = err.message ? err.message : 'Something went wrong';
        if (err.original && err.original.code && err.original.code === 'ER_DUP_ENTRY') {
          throw new CustomError(TAG_ALREADY_EXIST.code, TAG_ALREADY_EXIST.status, 'Tag already exists');
        }
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, message);
      }
    };

    const updateTag = async (data, tagId) => {
      let name;
      if (data.tag) {
        name = data.tag;
        data.alias = data.tag.toUpperCase();
        if (!name) {
          throw new CustomError(BLANK_TAG_NAME.code, BLANK_TAG_NAME.status, 'Blank tag name not allowed');
        }
      }
      if (data.name) {
        name = data.name;
        data.alias = data.name.toUpperCase();
        if (!name) {
          throw new CustomError(BLANK_TAG_NAME.code, BLANK_TAG_NAME.status, 'Blank tag name not allowed');
        }
      }
      try {
        const result = await tagRepository.update(data, tagId);
        return result;
      } catch (err) {
        const message = err.message ? err.message : 'Something went wrong';
        if (err.original && err.original.code && err.original.code === 'ER_DUP_ENTRY') {
          throw new CustomError(TAG_ALREADY_EXIST.code, TAG_ALREADY_EXIST.status, 'Tag already exists');
        }
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, message);
      }
    };

    const getAllTags = async ({ organisationId, entityType }) => {
      const tagsInstances = await tagRepository.findAllBy(['id', 'name', 'colorCode', 'isActive'], { organisationId, entityType, isActive: true });
      return tagsInstances.map((tag) => {
        tag = tag.get({ plain: true });
        return {
          label: tag.name,
          alias: tag.alias,
          value: tag.id,
          colorCode: tag.colorCode,
          tagId: tag.id,
          isActive: tag.isActive,
        };
      });
    };

    const listAllTags = async ({ organisationId, entityType, tagStatus }) => {
      const isActive = TAG_STATUS_ENUM?.[tagStatus]?.value ?? 0;
      const tagsInstances = await tagRepository.findAllTags(['id', 'name', 'colorCode'], { organisationId, entityType, isActive });
      return tagsInstances.map((tag) => {
        tag = tag.get({ plain: true });
        return {
          name: tag.name,
          alias: tag.alias,
          colorCode: tag.colorCode,
          tagId: tag.id,
          user: {
            walletAddress: tag.user.walletAddress,
            name: tag.user.name,
          },
        };
      });
    };

    const getEntityTagIdByIds = async (entityType, ids) => {
      const tagsInstances = await tagRepository.findAllBy(['id'], { entityType, id: ids });
      return tagsInstances.map((tag) => tag.id);
    };

    const getTagByNameAndOrganisationId = async (entityType, organisationId, tagName) => {
      const tagsInstances = await tagRepository.findAllBy(['id', 'name', 'alias'], { entityType, organisationId, alias: tagName });
      return tagsInstances.map((tag) => ({ id: tag.id, name: tag.name, alias: tag.alias }));
    };

    return {
      createTags,
      getAllTags,
      getEntityTagIdByIds,
      getTagByNameAndOrganisationId,
      createTag,
      updateTag,
      listAllTags,
    };
  }
);
