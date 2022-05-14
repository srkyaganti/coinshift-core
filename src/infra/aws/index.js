const AWS = require('aws-sdk');
const { omit } = require('ramda');

const httpContext = require('express-http-context');

const S3 = new AWS.S3();

module.exports = ({ cls, config, logger, constants: { environments } }) => {
  AWS.config.update({ region: config.AWS_REGION });

  const queueUrlConfig = new Map();

  const createQueue = (queueName, attributes) => {
    const sqs = new AWS.SQS({ apiVersion: '2012-11-05' });
    const params = { QueueName: queueName, Attributes: attributes };

    return sqs.createQueue(params).promise();
  };

  const getQueueUrlFromName = async (queueName) => {
    const sqs = new AWS.SQS({ apiVersion: '2012-11-05' });
    const params = { QueueName: queueName };
    let queueUrl = null;
    let queueResult = null;
    try {
      queueResult = await sqs.getQueueUrl(params).promise();
      queueUrl = queueResult.QueueUrl;
      return queueUrl;
    } catch (e) {
      await createQueue(queueName, {
        ReceiveMessageWaitTimeSeconds: '5',
      });
      queueResult = await sqs.getQueueUrl(params).promise();
      queueUrl = queueResult.QueueUrl;
      return queueUrl;
    }
  };

  const sendToQueue = async (queueName, message) => {
    const sqs = new AWS.SQS({
      apiVersion: '2012-11-05',
    });
    let queueUrl = queueUrlConfig.get(queueName);
    if (!queueUrl) {
      queueUrl = await getQueueUrlFromName(queueName);
      queueUrlConfig.set(queueName, queueUrl);
    }
    message.context = cls.getAllContext();
    delete message.context?.request?.resource?.schema;
    const params = { MessageBody: JSON.stringify(message), QueueUrl: queueUrl };
    const sended = await sqs.sendMessage(params).promise();
    logger.info(`Published ${JSON.stringify(message)} to ${queueName}`);
    logger.info(`sended :: ${JSON.stringify(sended)}`);
    return sended;
  };

  const registerSQSPooling = async (
    eventPublisher,
    queueName,
    opts = {
      executeAllSync: true,
    }
  ) => {
    const queueUrl = await getQueueUrlFromName(queueName);
    const params = {
      AttributeNames: ['SentTimestamp'],
      MaxNumberOfMessages: opts.maxNumberOfMessages || 10,
      MessageAttributeNames: ['All'],
      QueueUrl: queueUrl,
      VisibilityTimeout: opts.visibilityTimeout || 60,
      WaitTimeSeconds: opts.waitTimeSeconds || 10,
    };
    AWS.config.update({ region: config.AWS_REGION });
    const sqs = new AWS.SQS({ apiVersion: '2012-11-05' });
    const deleteMsgFromSQS = async (deleteParams, eventName) => {
      sqs
        .deleteMessage(deleteParams)
        .promise()
        .then(() => {
          logger.info(`Deleting ${eventName} From ${queueName} Successful, Delete Params :: ${JSON.stringify(deleteParams)}`);
        })
        .catch((err) => {
          logger.error(`Failed To delete ${eventName} from ${queueName} :: Error :: `, err);
        });
    };
    // eslint-disable-next-line no-constant-condition
    const pullMsgFromQueue = async () => {
      try {
        const data = await sqs.receiveMessage(params).promise();
        if (data.Messages && data.Messages.length > 0) {
          logger.info(`Data Messages :: ${JSON.stringify(data.Messages)}`);
          for (const message of data.Messages) {
            let messageBody = JSON.parse(message.Body);
            httpContext.middleware(null, null, async () => {
              cls.setAllContext(messageBody.context);
              messageBody = omit(['context'], messageBody);
              if (messageBody) {
                const deleteParams = { QueueUrl: queueUrl, ReceiptHandle: message.ReceiptHandle };
                const { eventName } = messageBody;
                logger.info(`Received Event :: ${eventName}, Message Data:: ${JSON.stringify(messageBody.data)}`);
                if (opts && opts.executeAllSync) {
                  await eventPublisher({ ...messageBody, opts })
                    .then(async () => {
                      logger.info(`Running Listeners in Sync for event :: ${eventName}`);
                      await deleteMsgFromSQS(deleteParams, eventName);
                    })
                    .catch(async (error) => {
                      logger.error(
                        `Error Running Listeners Sync :: Event :: ${eventName}, data: ${JSON.stringify(messageBody.data)}, Error ::`,
                        error
                      );
                      if (config.env !== environments.PRODUCTION && !error?.stack?.includes('Redlock._execute')) {
                        await deleteMsgFromSQS(deleteParams, eventName);
                      }
                    });
                } else {
                  await eventPublisher(messageBody)
                    .then(async () => {
                      logger.info(`Published Event Async:: ${eventName}`);
                      await deleteMsgFromSQS(deleteParams, eventName);
                    })
                    .catch((error) => {
                      logger.error(`Error Publishing Async Event :: ${eventName}, data: ${JSON.stringify(messageBody.data)}, Error ::`, error);
                    });
                }
              }
            });
          }
        }
        setImmediate(pullMsgFromQueue, 1000);
      } catch (error) {
        logger.error(`Failed To Pull Message, ${queueName} Error ::`, error);
        setImmediate(pullMsgFromQueue, 1000);
      }
    };
    setImmediate(pullMsgFromQueue, 1000);
  };

  const uploadLargeFileToS3 = async (largeObj, id, opts) => {
    const data = Buffer.from(JSON.stringify(largeObj));
    const params = { Bucket: opts.bucketName, Key: id, Body: data, ContentType: opts.contentType, ContentDisposition: 'inline' };
    try {
      const stored = await S3.upload(params).promise();
      logger.info('file uploaded Sucessfully ', stored);
      return stored.Location;
    } catch (err) {
      logger.error(err);
      throw err;
    }
  };

  const getPresignedURL = (key, opts) => S3.getSignedUrl('getObject', { Key: key, Bucket: opts.bucketName, Expires: opts.expires });

  return {
    sendToQueue,
    createQueue,
    registerSQSPooling,
    uploadLargeFileToS3,
    getPresignedURL,
  };
};
