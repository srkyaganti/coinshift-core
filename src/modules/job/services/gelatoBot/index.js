const { define } = require('src/containerHelper');

module.exports = define(
  'gelatoBotService',
  ({
    constants: { STREAMING, events },
    config,
    abis: {
      evm: { strollerManager: strollerManagerAbi },
    },
    web3,
    eventService,
    logger,
    lock,
  }) => {
    const init = async () => {
      for (const networkId of Object.keys(config.networks)) {
        const eventLock = await lock.constructRedisLock();
        if (STREAMING[networkId]) {
          const { strollerSmartContractAddress } = STREAMING[networkId];
          if (strollerSmartContractAddress) {
            const web3RpcInstance = web3.getWsWeb3InstanceWithProvidedOptions(config.networks[networkId].wsUrl);
            const strollerWsContract = new web3RpcInstance.eth.Contract(strollerManagerAbi, strollerSmartContractAddress);
            const result = new Promise((resolve, reject) => {
              strollerWsContract.events
                .PerformedTopUp({ fromBlock: 'latest' })
                .on('data', (event) => {
                  resolve(event);
                })
                .on('error', (err) => {
                  reject(err);
                });
            });
            result
              .then(async (data) => {
                const { returnValues } = data;
                returnValues.networkId = networkId;
                try {
                  await lock.lockResource(eventLock, returnValues.id, 1000 * 60 * 5);
                  logger.info(`Publish event to notify topup :: ${JSON.stringify(returnValues)}`);
                  returnValues && (await eventService.publishAppEvent(events.GELATO.TOP_UP, returnValues));
                  // eslint-disable-next-line no-empty
                } catch (error) {}
              })
              .catch((error) => logger.error('Error while getting event from stroller', error));
          }
        }
      }
    };

    return {
      init,
    };
  }
);
