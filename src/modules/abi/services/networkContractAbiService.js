const { define } = require('src/containerHelper');

module.exports = define(
  'networkContractAbiService',
  ({ networkContractAbiRepository, abiService, logger, CustomError, constants: { ABI_NOT_FOUND } }) => {
    const getAbiForNetworkContract = async ({ networkId, contractAddress, getFile = true }) => {
      try {
        const networkContractAbi = await networkContractAbiRepository.findBy(['abiId', 'contractName'], { networkId, contractAddress });

        if (!networkContractAbi) {
          const abi = await abiService.fetchAbiFromExplorer({ networkId, contractAddress });
          const contractName = await abiService.fetchContractNameFromExplorer({ networkId, contractAddress });
          await networkContractAbiRepository.create({ networkId, contractAddress, abiId: abi.id, contractName });
          return { ...abi, contractName };
        }

        if (!getFile) {
          return { abiId: networkContractAbi.abiId, contractName: networkContractAbi.contractName };
        }

        const abi = await abiService.getAbiById(networkContractAbi.abiId);

        if (!abi) {
          throw new CustomError(
            ABI_NOT_FOUND.code,
            ABI_NOT_FOUND.status,
            `ABI not found for given networkId :: ${networkId}, contractAddress :: ${contractAddress}`
          );
        }

        return {
          abiId: networkContractAbi.abiId,
          abi: abi.abi,
          contractName: networkContractAbi.contractName,
        };
      } catch (error) {
        if (error instanceof CustomError) {
          logger.error(error.message);
          throw new Error(error.message);
        } else {
          logger.error(`Error while getting contract abi for ${networkId} and ${contractAddress}`, error);
          throw error;
        }
      }
    };

    const createNetworkContractAbi = async ({ networkId, contractAddress, abiId }) => {
      try {
        await networkContractAbiRepository.create({ networkId, contractAddress, abiId });
      } catch (error) {
        logger.error(`Error while saving abi`, error);
        throw error;
      }
    };

    const saveNetworkContractAbi = async ({ networkId, contractAddress, abi }) => {
      try {
        const abiId = await abiService.saveAbi(abi);
        await networkContractAbiRepository.create({ networkId, contractAddress, abiId });
      } catch (error) {
        logger.error(`Error while saving abi`, error);
        throw error;
      }
    };

    return {
      getAbiForNetworkContract,
      createNetworkContractAbi,
      saveNetworkContractAbi,
    };
  }
);
