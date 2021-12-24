/* eslint-disable */
module.exports = ({ sequelize }) => {
  const transaction =
    (fn) =>
    async (...args) => {
      sequelize.sequelize.transaction((t) => fn(...args));
    };

  return {
    transaction,
  };
};
