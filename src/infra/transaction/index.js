/* eslint-disable */
module.exports = ({ sequelize }) => {
  const transaction =
    (fn) =>
    async (...args) => {
      return await sequelize.sequelize.transaction((t) => fn(...args));
    };

  return {
    transaction,
  };
};
