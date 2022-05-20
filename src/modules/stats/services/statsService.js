const { define } = require('src/containerHelper');

module.exports = define('statsService', ({ organisationRepository, userRepository, accountRepository }) => {
  const getStats = async () => {
    const orgCount = await organisationRepository.findCount();
    const accCount = await accountRepository.findCount();
    const userCount = await userRepository.findCount();
    return {
      orgCount,
      accCount,
      userCount,
    };
  };
  return {
    getStats,
  };
});
