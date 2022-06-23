const { define } = require('src/containerHelper');

module.exports = define(
  'snapShotService',
  ({ awsService, snapShotRepository, eventService, constants: { events, BUCKET_LIST }, logger, snapshotConfig, utils }) => {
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

    const _validate = async ({ schema, result }) => {
      const firstToken = Object.keys(result)[0];
      const validationBody = result[firstToken];
      await utils.schemaValidate(schema, validationBody);
    };

    const createSnapShotEventHandler = async ({ data }) => {
      const { entityId: address, entityType, snapShotId } = data;
      try {
        const snapshotConf = snapshotConfig.config;
        const { fnList, fiatCurrency, schema } = snapshotConf[entityType];
        const key = utils.getUUID();
        const finalResult = {
          fiatCurrency,
        };

        for (const { fn, networkType, protocol } of fnList) {
          const result = await fn({
            address: [address],
            networkType,
          });
          // PUT validation of result with proper response, check for first object
          await _validate({ schema, result });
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
      } catch (error) {
        logger.error(`Error while running snapshot service for entity type ${entityType} entityId ${address} and snapshotId ${snapShotId}`, error);
      }
    };

    const initiateSnapShot = async (body) => {
      const { entityType, entityId } = body;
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

    // create factory for storing all types of snapshots. Currently it will be used only for json
    const captureSnapShotEventHandler = async ({ data }) => {
      const { entityId, entityType } = data;
      let { snapshot } = data;
      snapshot = JSON.stringify(snapshot);
      try {
        await snapShotRepository.create({ entityType, entityId, status: 'COMPLETED', snapshot, snapshotType: 'JSON' });
        // eslint-disable-next-line no-empty
      } catch (error) {}
    };

    const getSnapShotByEntityIdEntityType = async ({ entityId, entityType }) =>
      snapShotRepository.findBy(['snapshot'], { entityId, entityType, snapshotType: 'JSON' });

    return {
      initiateSnapShot,
      getSnapShotByEntityIdEntityType,
      captureSnapShotEventHandler: eventService.subscribeToAppEvent([events.SNAPSHOT.CREATE.JSON], captureSnapShotEventHandler),
      createSnapShotEventHandler: eventService.subscribeToAppEvent([events.SNAPSHOT_CHANNEL], createSnapShotEventHandler),
    };
  }
);
