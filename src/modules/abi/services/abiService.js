const { define } = require('src/containerHelper');
const md5 = require('md5');

module.exports = define(
  'abiService',
  ({
    abiRepository,
    logger,
    CustomError,
    constants: { ABI_NOT_FOUND },
    awsService,
    config: {
      buckets: { abis: abisBucket },
      networks,
    },
    httpClient,
    utils,
  }) => {
    const _getAbi = async (where) => {
      try {
        const abi = await abiRepository.findBy(['id', 'location', 'hash'], where);
        if (!abi) {
          return null;
        }

        const file = await awsService.getFileFromS3({ bucketName: abisBucket, key: abi.location });

        if (!file) {
          throw new CustomError(ABI_NOT_FOUND.code, ABI_NOT_FOUND.status, 'ABI not found for given hash');
        }

        return {
          id: abi.id,
          abi: JSON.parse(file.Body.toString('utf-8')),
          hash: abi.hash,
        };
      } catch (error) {
        logger.error(`Error while getting abi`, error);
        throw error;
      }
    };

    const getAbiById = async (id) => _getAbi({ id });

    const getAbiByHash = async (hash) => _getAbi({ hash });

    const saveAbi = async (abi) => {
      try {
        const hash = md5(JSON.stringify(abi));

        const abiExists = await getAbiByHash(hash);
        if (!!abiExists) {
          return abiExists.id;
        }

        const key = utils.getUUID();
        await awsService.uploadLargeFileToS3(abi, key, { bucketName: abisBucket, contentType: 'json' });

        await abiRepository.create({ id: key, location: key, hash });

        return key;
      } catch (error) {
        logger.error(`Error while saving abi in db`, error);
        throw error;
      }
    };

    const fetchAbiFromExplorer = async ({ networkId, contractAddress }) => {
      try {
        const { explorerApiUrl, explorerApiKey } = networks[networkId];
        if (!explorerApiUrl || !explorerApiKey) {
          throw new Error(`AbiService explorerApiUrl || explorerApiKey are not defined`);
        }

        const url = `${explorerApiUrl}?module=contract&action=getabi&address=${contractAddress}&apikey=${explorerApiKey}`;
        const response = await httpClient.get({ url, headers: { accept: 'application/json' }, options: { timeout: 10000 } }).catch();
        if (response.status !== 200) {
          throw new CustomError(ABI_NOT_FOUND.code, ABI_NOT_FOUND.status, 'ABI not found for given hash');
        }

        if (response.data.status !== '1') {
          throw new CustomError(ABI_NOT_FOUND.code, ABI_NOT_FOUND.status, `ABI not found for given hash ${response.data.result}`);
        }
        const abiId = await saveAbi(response.data.result);

        return {
          id: abiId,
          abi: JSON.parse(response.data.result),
        };
      } catch (error) {
        if (error instanceof CustomError) {
          logger.error(error.data);
          throw new Error(error.data);
        } else {
          logger.error(`Error while fetching abi from explorer for ${networkId} and ${contractAddress}`, error);
          throw error;
        }
      }
    };

    const fetchContractNameFromExplorer = async ({ networkId, contractAddress }) => {
      try {
        const { explorerApiUrl, explorerApiKey } = networks[networkId];
        if (!explorerApiUrl || !explorerApiKey) {
          throw new Error(`AbiService explorerApiUrl || explorerApiKey are not defined`);
        }

        const url = `${explorerApiUrl}?module=contract&action=getsourcecode&address=${contractAddress}&apikey=${explorerApiKey}`;
        const response = await httpClient.get({ url, headers: { accept: 'application/json' }, options: { timeout: 10000 } }).catch();
        if (response.status !== 200) {
          logger.warn(`fetchContractNameFromExplorer - HTTP request failed (${response.status})`);
          return null;
        }

        if (response.data.status !== '1') {
          logger.warn(`fetchContractNameFromExplorer - API failed to get data (${contractAddress})`);
          return null;
        }
        return response.data.result[0]?.ContractName;
      } catch (error) {
        logger.error(`Error while fetching ContractName from explorer for ${networkId} and ${contractAddress}`, error);
        return null;
      }
    };

    return {
      getAbiById,
      getAbiByHash,
      saveAbi,
      fetchAbiFromExplorer,
      fetchContractNameFromExplorer,
    };
  }
);
