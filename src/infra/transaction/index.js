module.exports = ({ sequelize }) => {
  const transaction =
    (fn) =>
    async (...args) => {
      console.log(args);
      sequelize.sequelize.transaction((t) => {
        return fn(...args);
      });
    }

  return {
    transaction: transaction,
  };
};
