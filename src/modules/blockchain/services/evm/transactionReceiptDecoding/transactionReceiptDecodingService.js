const { define } = require('src/containerHelper');
const abiDecoder = require('abi-decoder');

module.exports = define(
  'transactionReceiptDecodingService',
  ({
    logger,
    networkContractAbiService,
    abis: { evm },
    gnosisAssets: {
      latest: {
        multiSend: { abi: multiSendAbi },
        gnosisSafeL2: { abi: gnosisSafeL2Abi },
        proxyFactory: { abi: proxyFactoryAbi },
      },
    },
  }) => {
    const decodeTransactionLogs = async ({ networkId, transactionReceipt }) => {
      if (!transactionReceipt) {
        logger.info('No transaction receipt to decode');
        return [];
      }
      let abi;
      try {
        abi = await networkContractAbiService.getAbiForNetworkContract({ networkId, contractAddress: transactionReceipt.to });
        // eslint-disable-next-line no-empty
      } catch (error) {}

      if (!abi) {
        logger.info(`No ABI found for contract ${transactionReceipt.to} on network ${networkId}`);
        return [];
      }

      // TODO: adding included ABIs to abiDecoder
      abiDecoder.addABI(abi.abi);
      Object.values(evm).forEach(abiDecoder.addABI);
      abiDecoder.addABI(multiSendAbi);
      abiDecoder.addABI(gnosisSafeL2Abi);
      abiDecoder.addABI(proxyFactoryAbi);

      const decodedLogs = abiDecoder.decodeLogs(transactionReceipt.logs);

      if (!decodedLogs) {
        logger.info(`No decoded logs found for transaction ${transactionReceipt.transactionHash}`);
        return [];
      }

      return decodedLogs;
    };

    return { decodeTransactionLogs };
  }
);
