const { define } = require('src/containerHelper');
const crypto = require('crypto');
const EthCrypto = require('eth-crypto');

module.exports = define('v1MigrationUtilService', ({ v1MigrationRepository }) => {
  // Migrated from coinshift-sdk
  const _createHash = (data) => {
    const hash = crypto.createHash('sha256');
    hash.update(data);
    return hash.digest('hex');
  };

  const _getEncryptionKey = (signature, safeAddress) => _createHash(signature + safeAddress);

  const _getKeyPair = (signature) => {
    const entropy = Buffer.from(signature, 'utf-8'); // must contain at least 128 chars
    const identity = EthCrypto.createIdentity(entropy);
    const { publicKey, privateKey } = identity;
    return { publicKey, privateKey };
  };

  const _decryptUsingSignatures = async (data, signature, organisationType) => {
    if (organisationType === undefined || organisationType === 0) {
      const { privateKey } = _getKeyPair(signature);

      const str = EthCrypto.cipher.parse(data);

      return EthCrypto.decryptWithPrivateKey(privateKey, str);
    }
    return data;
  };
  // End of migrated code from coinshift-sdk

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

  const generateEncryptionKey = async ({ accountAddress, signature }) => _getEncryptionKey(signature, accountAddress);

  const getEncryptionKey = async (data, sign, organisationType) => {
    try {
      return _decryptUsingSignatures(data, sign, organisationType);
    } catch (err) {
      console.error(err);
      return '';
    }
  };

  return { getMigrationStatusMap, generateEncryptionKey, getEncryptionKey };
});
