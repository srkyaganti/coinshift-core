const { define } = require('src/containerHelper');

module.exports = define('migrationJobService', ({ v1MigrationService }) => {
  const runV1FailureMigrations = () => v1MigrationService.getFailedJobs();

  return { runV1FailureMigrations };
});
