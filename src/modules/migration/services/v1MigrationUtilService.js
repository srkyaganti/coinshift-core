const { define } = require('src/containerHelper');
const { cryptoUtils } = require('coinshift-sdk');

module.exports = define('v1MigrationUtilService', ({ v1MigrationRepository }) => {
  const getMigrationStatusMap = async ({ accountIds }) => {
    const migrations = await v1MigrationRepository.findAll(['userId', 'organisationId', 'accountId', 'migrationStatus', 'signature'], {
      accountId: accountIds,
    });
    const [migrationAccountOrgMap, userSignatureMap] = [new Map(), new Map()];
    if (migrations) {
      for (const migration of migrations) {
        userSignatureMap.set(`${migration.userId}`, { signature: migration.signature });
        migrationAccountOrgMap.set(`${migration.accountId}#${migration.organisationId}`, { migrationStatus: migration.migrationStatus });
      }
    }
    return { migrationAccountOrgMap, userSignatureMap };
  };

  const generateEncryptionKey = async ({ accountAddress, signature }) => cryptoUtils.getEncryptionKey(signature, accountAddress);

  const getEncryptionKey = async (data, sign, organisationType) => {
    try {
      const encryptionKey = await cryptoUtils.decryptUsingSignatures(data, sign, organisationType);
      return encryptionKey;
    } catch (err) {
      console.error(err);
      return '';
    }
  };

  return { getMigrationStatusMap, generateEncryptionKey, getEncryptionKey };
});
