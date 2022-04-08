const { define } = require('src/containerHelper');

module.exports = define('tagRepository', ({ sequelize }) => {
  const tagModel = sequelize.tag;
  const userModel = sequelize.user;

  const create = (data) => tagModel.create(data);

  const bulkCreate = (data) => tagModel.bulkCreate(data, { ignoreDuplicates: true });

  const findAllBy = (attributesArr, search) => tagModel.findAll({ attributes: attributesArr, where: search });

  const findBy = (attributesArr, search) => tagModel.findOne({ attributes: attributesArr, where: search });

  const update = (data, tagId) => tagModel.update(data, { where: { id: tagId } });

  const findAllTags = (attributesArr, search) =>
    tagModel.findAll({
      attributes: attributesArr,
      where: search,
      include: [
        {
          model: userModel,
          attributes: ['walletAddress', 'name'],
        },
      ],
    });

  return { create, bulkCreate, findAllBy, update, findBy, findAllTags };
});
