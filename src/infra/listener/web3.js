module.exports = ({ utils }) => {
  const getTransactionReceipt = ({ safeAddress, transactionHash, web3RpcInstance }) =>
    // eslint-disable-next-line no-async-promise-executor
    new Promise(async (resolve, reject) => {
      const sleepTime = 12 * 1000; // 12 seconds
      let retryCount = 150; // 150 * 12 seconds = 30 minutes

      do {
        const transactionReceipt = await web3RpcInstance.eth.getTransactionReceipt(transactionHash);
        if (transactionReceipt) {
          if (safeAddress) {
            const transactionStatusLogs = transactionReceipt.logs.filter((log) => log.address.toLowerCase() === safeAddress.toLowerCase());
            transactionStatusLogs
              .filter((log) => log.topics[0] === '0x442e715f626346e8c54381002da614f62bee8d27386535b2521ec8540898556e') // Success
              .forEach(() => {
                transactionReceipt.status = true;
              });

            transactionStatusLogs
              .filter((log) => log.topics[0] === '0x23428b18acfb3ea64b08dc0c1d296ea9c09702c09083ca5272e64d115b687d23') // Failed
              .forEach(() => {
                transactionReceipt.status = false;
              });
          }

          resolve(transactionReceipt);
        }
        await utils.sleep(sleepTime);
      } while (retryCount-- > 0);

      // eslint-disable-next-line prefer-promise-reject-errors
      reject(`Transaction ${transactionHash} not mined after 30 minutes`);
    });
  return { getTransactionReceipt };
};
