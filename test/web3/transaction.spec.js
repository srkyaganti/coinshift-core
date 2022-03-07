const { expect } = require('chai');
const { services, logger, web3, config, gnosisAssets } = require('../factory');

describe('Transaction', () => {
  it('Create Safe Call data', async () => {
    const gnosisService = services('gnosisService');
    // the length of ownerAddresses should be greater than threshold
    // const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[4].networkRpcUrl);
    const [threshold, networkId, ownerAddresses] = ['1', '4', ['0x424A05579b66d8d83d9584D1Bf276E79B4eB5C1f']];
    // backend
    const callData = await gnosisService.createSafeCallData({ threshold, networkId, ownerAddresses });
    logger.info(`CallData is ${JSON.stringify(callData)}`);

    // frontend
    // const tx = { to: callData.default.to, data: callData.default.calldata, value: 0, gas: callData.default.gasLimit, gasPrice: 2 * 10 ** 9 };
    // logger.info(tx);
    // const signedTransaction = await web3RpcInstance.eth.accounts.signTransaction(
    //   tx,
    //   'REDACTED'
    // );
    // logger.info(signedTransaction);
    // const transaction = await web3RpcInstance.eth.sendSignedTransaction(signedTransaction.rawTransaction);
    // logger.info(JSON.stringify(transaction));

    // setTimeout(async () => {
    //   // backend
    //   // getTransactionReceipt => txHash
    //   const gnosisProxyContract = new web3RpcInstance.eth.Contract(gnosisAssets.latest.proxyFactory.abi, callData.default.to);
    //   const events = await gnosisProxyContract.getPastEvents('ProxyCreation', {
    //     fromBlock: transaction.blockNumber,
    //     toBlock: transaction.blockNumber,
    //   });
    //   logger.info(JSON.stringify(events));

    //   // const event = events.find((singleEvent) => singleEvent.transactionHash === transaction.transactionHash);
    //   // //newlycreate safe address is
    //   // logger.info(event.returnValues.proxy);
    // }, 10000);
  });

  it('Create Safe Call data with threshold more than owneraddresses', async () => {
    const gnosisService = services('gnosisService');
    // the length of ownerAddresses should be greater than threshold
    const [threshold, networkId, ownerAddresses] = ['2', '4', ['0x62C236eDf6310a0298e54CCA8D6fa6a0cBF9B324']];
    try {
      await gnosisService.createSafeCallData({ threshold, networkId, ownerAddresses });
    } catch (error) {
      expect(error.message).to.eq('Returned error: execution reverted');
    }
  });

  it('Create Safe Call data with threshold less than owneraddresses', async () => {
    const gnosisService = services('gnosisService');
    // the length of ownerAddresses should be greater than threshold
    const [threshold, networkId, ownerAddresses] = [
      '1',
      '4',
      ['0x62C236eDf6310a0298e54CCA8D6fa6a0cBF9B324', '0xB55835B2BCd5B1DeeDd86861594A8b62765Ff809'],
    ];
    const callData = await gnosisService.createSafeCallData({ threshold, networkId, ownerAddresses });
    logger.info(`CallData is ${JSON.stringify(callData)}`);
    expect(callData.networkId).to.eq(parseInt(networkId, 10));
  });
});
