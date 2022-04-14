const { define } = require('src/containerHelper');
const { Op } = require('sequelize');

module.exports = define('userPreferencesService', ({ userPreferencesRepository, constants: { sequelizeSearch }, utils, logger }) => {
  const createUserPreference = async (data) => {
    await userPreferencesRepository.create(data);
  };

  const getUserPreference = async (userId) => {
    let userPreference = await userPreferencesRepository.findBy(['id', 'userId', 'preferences'], { userId });
    userPreference = userPreference.get({ plain: true });
    if (!userPreference.preferences) {
      userPreference.preferences = {};
    }
    return userPreference;
  };

  return { createUserPreference, getUserPreference };
});
