const cls = require('cls-hooked');

const nsid = 'a6a29a6f-6747-4b5f-b99f-07ee96e32f88';
const AWS = require('aws-sdk');

const S3 = new AWS.S3();

module.exports = ({ config, logger }) => {
  AWS.config.update({
    region: config.AWS_REGION,
  });

  const queueUrlConfig = new Map();

  const createQueue = (queueName, attributes) => {
    const sqs = new AWS.SQS({
      apiVersion: '2012-11-05',
    });
    const params = {
      QueueName: queueName,
      Attributes: attributes,
    };

    return sqs.createQueue(params).promise();
  };

  const sqsMiddleware = async (message, next) => {
    const ns = cls.getNamespace(nsid) || cls.createNamespace(nsid);
    return ns.runAndReturn(() => next(message));
  };

  const getQueueUrlFromName = async (queueName) => {
    const sqs = new AWS.SQS({
      apiVersion: '2012-11-05',
    });
    const params = {
      QueueName: queueName,
    };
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
    const params = {
      MessageBody: JSON.stringify(message),
      QueueUrl: queueUrl,
    };
    return sqs.sendMessage(params).promise();
  };

  // Changed to Throttling :)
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
      VisibilityTimeout: opts.visibilityTimeout || 150,
      WaitTimeSeconds: opts.waitTimeSeconds || 10,
    };
    AWS.config.update({
      region: config.AWS_REGION,
    });
    const sqs = new AWS.SQS({
      apiVersion: '2012-11-05',
    });
    const deleteMsgFromSQS = async (deleteParams, eventName) => {
      sqs
        .deleteMessage(deleteParams)
        .promise()
        .then((res) => {
          logger.info(
            `Deleting ${eventName} From ${queueName} Successful, Delete Params :: ${JSON.stringify(
              deleteParams
            )}`
          );
        })
        .catch((err) => {
          logger.error(
            `Failed To delete ${eventName} from ${queueName} :: Error :: `,
            err
          );
        });
    };
    // this will be throttled
    const pullMsgFromQueue = async () => {
      await sqs
        .receiveMessage(params)
        .promise()
        .then(async (data) => {
          if (data.Messages && data.Messages.length > 0) {
            for (const dataMessage of data.Messages) {
              await sqsMiddleware(dataMessage, async (message) => {
                const messageBody = JSON.parse(message.Body);
                if (messageBody) {
                  const deleteParams = {
                    QueueUrl: queueUrl,
                    ReceiptHandle: message.ReceiptHandle,
                  };
                  const { eventName } = messageBody;
                  logger.info(
                    `Received Event :: ${eventName}, Message Data:: ${JSON.stringify(
                      messageBody.data
                    )}`
                  );
                  if (opts && opts.executeAllSync) {
                    await eventPublisher({
                      ...messageBody,
                      opts,
                    })
                      .then(async (res) => {
                        logger.info(
                          `Running Listeners in Sync for event :: ${eventName}`
                        );
                        await deleteMsgFromSQS(deleteParams, eventName);
                      })
                      .catch((error) => {
                        logger.error(
                          `Error Running Listeners Sync :: Event :: ${eventName}, data: ${JSON.stringify(
                            messageBody.data
                          )}, Error ::`,
                          error
                        );
                      });
                  } else {
                    await eventPublisher(messageBody)
                      .then(async () => {
                        logger.info(`Published Event Async:: ${eventName}`);
                        await deleteMsgFromSQS(deleteParams, eventName);
                      })
                      .catch((error) => {
                        logger.error(
                          `Error Publishing Async Event :: ${eventName}, data: ${JSON.stringify(
                            messageBody.data
                          )}, Error ::`,
                          error
                        );
                      });
                  }
                }
              });
            }
          }
          setImmediate(pullMsgFromQueue, 1000);
        })
        .catch((error) => {
          logger.error(` Failed To Pull Message, ${queueName} Error ::`, error);
          setImmediate(pullMsgFromQueue, 1000);
        });
    };
    setImmediate(pullMsgFromQueue, 1000);
  };

  const uploadLargeFileToS3 = async (largeObj, id) => {
    const data = Buffer.from(JSON.stringify(largeObj));
    const params = {
      Bucket: 'coinshift-snapshot',
      Key: id,
      Body: data,
      ContentType: 'application/json',
      ContentDisposition: 'inline',
    };
    try {
      const stored = await S3.upload(params).promise();
      logger.info('file uploaded Sucessfully ', stored);
      return stored.Location;
    } catch (err) {
      logger.error(err);
      throw err;
    }
  };

  const getPresignedURL = async (key) => {
    const signedUrl = S3.getSignedUrl('getObject', {
      Key: key,
      Bucket: 'coinshift-snapshot',
      Expires: 60 * 60 * 24, // S3 default is 900 seconds (15 minutes)
    });
    return signedUrl;
  };

  return {
    sendToQueue,
    createQueue,
    registerSQSPooling,
    uploadLargeFileToS3,
    getPresignedURL,
  };
};
