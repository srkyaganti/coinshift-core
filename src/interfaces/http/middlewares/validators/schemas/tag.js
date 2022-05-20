const Joi = require('joi');
const { TAG_TYPES, TAG_STATUS_ENUM } = require('src/constants');

module.exports = {
  createTags: Joi.object()
    .required()
    .keys({
      tags: Joi.array().required().items(Joi.string().uppercase().required()),
      entityType: Joi.string()
        .valid(...Object.values(TAG_TYPES))
        .required(),
    }),

  createTag: Joi.object()
    .required()
    .keys({
      tag: Joi.string().required(),
      colorCode: Joi.string().optional(),
      entityType: Joi.string()
        .valid(...Object.values(TAG_TYPES))
        .required(),
    }),

  getTags: Joi.object().keys({
    entityType: Joi.string()
      .valid(...Object.values(TAG_TYPES))
      .required(),
  }),
  listTags: Joi.object().keys({
    entityType: Joi.string()
      .valid(...Object.values(TAG_TYPES))
      .required(),
    tagStatus: Joi.string()
      .valid(...Object.keys(TAG_STATUS_ENUM))
      .required(),
  }),

  assignTag: Joi.object()
    .required()
    .keys({
      entityId: Joi.string().required(),
      entityType: Joi.string()
        .valid(...Object.values(TAG_TYPES))
        .required(),
      tagIds: Joi.array().required().items(Joi.string().required()),
    }),

  removeTag: Joi.object()
    .required()
    .keys({
      entityId: Joi.string().required(),
      entityType: Joi.string()
        .valid(...Object.values(TAG_TYPES))
        .required(),
      tagIds: Joi.array().required().items(Joi.string().required()),
    }),

  updateTag: Joi.object().keys({
    isActive: Joi.boolean().optional(),
    tag: Joi.string().optional(),
    name: Joi.string().optional(),
    colorCode: Joi.string().optional(),
  }),
};
