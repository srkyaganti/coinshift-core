const { define } = require('src/containerHelper');

module.exports = define('statsService', ({ organisationRepository, userRepository, accountRepository }) => {
  const getStats = async () => {
    const [orgCount, accCount, userCount] = await Promise.all([
      organisationRepository.findCount(),
      accountRepository.findCount(),
      userRepository.findCount(),
    ]);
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
