const { define } = require('src/containerHelper');
const { loggers } = require('winston');

module.exports = define(
  'snapShotService',

  ({
    evmSnapShotService,
    awsService,
    snapShotRepository,
    eventService,
    constants: { events },
    logger,
    utils,
  }) => {
    const createSnapShotEventHandler = async ({ eventName, data }) => {
      const { address, networkType, snapShotId } = data;
      const key = utils.getUUID();
      const finalResult = {
        fiatCurrency: 'USD',
      };
      const { wallet } = await evmSnapShotService.getPointInTimeSnapshot({
        address,
        networkType,
      });
      finalResult.balances = wallet;
      const location = await awsService.uploadLargeFileToS3(
        finalResult,
        `${key}.json`
      );
      await snapShotRepository.update(
        {
          snapshot: location,
          status: 'COMPLETE',
        },
        snapShotId
      );
      const url = await awsService.getPresignedURL(`${key}.json`);
      logger.info(`Get Presigned URL ${url}`);
      return finalResult;
    };

    const initiateSnapShot = async () => {
      const [address, networkType] = [
        ['0x5e14ed9dCeE22ba758E8de482301028b261c4a14'],
        'evm',
      ];
      const snapShotCreated = await snapShotRepository.create({
        entityType: 'accounts',
        entityId: address[0],
        status: 'PENDING',
        snapshot: '',
      });
      // store in database
      await eventService.publishAppEvent(events.SNAPSHOT_CHANNEL, {
        address,
        networkType,
        snapShotId: snapShotCreated.id,
      });
    };

    return {
      initiateSnapShot,
      createSnapShotEventHandler: eventService.subscribeToAppEvent(
        [events.SNAPSHOT_CHANNEL],
        createSnapShotEventHandler
      ),
    };
  }
);
