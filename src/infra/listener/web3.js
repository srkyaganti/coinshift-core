module.exports = ({ utils }) => {
  const getTransactionReceipt = async ({ safeAddress, transactionHash, web3RpcInstance }) => {
    const sleepTime = 12 * 1000; // 12 seconds
    let retryCount = 150; // 150 * 12 seconds = 30 minutes

    do {
      const transactionReceipt = await web3RpcInstance.eth.getTransactionReceipt(transactionHash);
      if (transactionReceipt) {
        if (safeAddress) {
          const transactionStatusLog = transactionReceipt.logs.find((log) => log.address === safeAddress);
          if (transactionStatusLog) {
            transactionReceipt.status = transactionStatusLog.topics[0] === '0x442e715f626346e8c54381002da614f62bee8d27386535b2521ec8540898556e';
          }
        }

        return { success: true, transactionReceipt };
      }
      await utils.sleep(sleepTime);
    } while (retryCount-- > 0);

    return { success: false };
  };

  return { getTransactionReceipt };
};
