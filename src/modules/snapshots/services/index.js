const { define } = require('src/containerHelper');

module.exports = define(
  'snapShotService',
  ({
    awsService,
    snapShotRepository,
    eventService,
    constants: { events, BUCKET_LIST },
    logger,
    snapshotConfig,
    utils,
  }) => {
    const _uploadFile = async ({ body, key }) => {
      await awsService.uploadLargeFileToS3(body, key, {
        bucketName: BUCKET_LIST.snapshot,
        contentType: 'application/json',
      });
    };

    const _getPredesignedUrl = ({ key }) =>
      awsService.getPresignedURL(key, {
        bucketName: BUCKET_LIST.snapshot,
        expires: 60 * 60 * 24,
      });

    const createSnapShotEventHandler = async ({ data }) => {
      const { entityId: address, entityType, snapShotId } = data;
      const snapshotConf = snapshotConfig.config;
      const { fnList, fiatCurrency } = snapshotConf[entityType];
      const key = utils.getUUID();
      const finalResult = {
        fiatCurrency,
      };

      for (const { fn, networkType, protocol } of fnList) {
        const result = await fn({
          address: [address],
          networkType,
        });
        // PUT validation of result with proper response
        finalResult[protocol] = result;
      }

      await _uploadFile({ body: finalResult, key: `${key}.json` });
      await snapShotRepository.update(
        {
          snapshot: `${key}.json`,
          status: 'COMPLETE',
        },
        snapShotId
      );
      const url = await _getPredesignedUrl({ key: `${key}.json` });
      logger.info(`Get Presigned URL ${url}`);
      return finalResult;
    };

    const initiateSnapShot = async (body) => {
      const { entityType, entityId } = body;
      // const [address, networkType] = [
      //   ['0x5e14ed9dCeE22ba758E8de482301028b261c4a14'],
      //   'evm',
      // ];
      const snapShotCreated = await snapShotRepository.create({
        entityType,
        entityId,
        status: 'PENDING',
        snapshot: '',
      });
      await eventService.publishAppEvent(events.SNAPSHOT_CHANNEL, {
        entityId,
        entityType,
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
