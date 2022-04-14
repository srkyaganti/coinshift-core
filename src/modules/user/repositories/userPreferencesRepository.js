const { define } = require('src/containerHelper');

module.exports = define('userPreferencesRepository', ({ sequelize }) => {
  const userPreferenceModel = sequelize.user_preferences;

  const create = (data) => userPreferenceModel.create({ ...data, isActive: 1 });

  const findBy = (attributesArr, search) => userPreferenceModel.findOne({ attributes: attributesArr, where: search });

  return { create, findBy };
});
