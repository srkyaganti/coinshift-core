const AWS = require('aws-sdk');
const { omit } = require('ramda');
const { SQSClient, SendMessageCommand, DeleteMessageCommand, ReceiveMessageCommand } = require('@aws-sdk/client-sqs');

const httpContext = require('express-http-context');

const S3 = new AWS.S3();

module.exports = ({ cls, config, logger }) => {
  AWS.config.update({ region: config.awsRegion });
  const sqsClient = new SQSClient({ region: config.awsRegion });

  const sendToQueue = async (queueUrl, message) => {
    message.context = cls.getAllContext();
    delete message.context?.request?.resource?.schema;
    const params = { MessageBody: JSON.stringify(message), QueueUrl: queueUrl };
    return sqsClient.send(new SendMessageCommand(params));
  };

  const registerSQSPooling = async (eventPublisher, queueUrl) => {
    const params = {
      AttributeNames: ['SentTimestamp'],
      MaxNumberOfMessages: 10,
      MessageAttributeNames: ['All'],
      QueueUrl: queueUrl,
      VisibilityTimeout: 60,
      WaitTimeSeconds: 10,
    };

    const deleteMsgFromSQS = async (deleteParams, eventName) => {
      sqsClient
        .send(new DeleteMessageCommand(deleteParams))
        .then(() => {
          logger.info(`Deleting ${eventName} From ${queueUrl} Successful, Delete Params :: ${JSON.stringify(deleteParams)}`);
        })
        .catch((err) => {
          logger.error(`Failed To delete ${eventName} from ${queueUrl} :: Error :: `, err);
        });
    };

    // eslint-disable-next-line no-constant-condition
    const pullMsgFromQueue = async () => {
      try {
        const data = await sqsClient.send(new ReceiveMessageCommand(params));
        if (!data.Messages) {
          setTimeout(pullMsgFromQueue, 5000);
          return;
        }

        for (const message of data.Messages) {
          let messageBody = JSON.parse(message.Body);
          httpContext.middleware(null, null, async () => {
            cls.setAllContext(messageBody.context);
            messageBody = omit(['context'], messageBody);
            if (!messageBody) {
              return;
            }

            const deleteParams = { QueueUrl: queueUrl, ReceiptHandle: message.ReceiptHandle };

            const { eventName } = messageBody;

            logger.info(`Received Event :: ${eventName}, Message Data:: ${JSON.stringify(messageBody)}`);

            eventPublisher(messageBody)
              .then(async () => {
                await deleteMsgFromSQS(deleteParams, eventName);
              })
              .catch(async (error) => {
                logger.error(`Error Running Listeners Sync :: Event :: ${eventName}, data: ${JSON.stringify(messageBody.data)}, Error ::`, error);
                if (!error?.stack?.includes('Redlock._execute')) {
                  await deleteMsgFromSQS(deleteParams, eventName);
                }
              });
          });
        }

        setTimeout(pullMsgFromQueue, 5000);
      } catch (error) {
        logger.error(`Failed To Pull Message, ${queueUrl} Error ::`, error);
        setTimeout(pullMsgFromQueue, 5000);
      }
    };

    setImmediate(pullMsgFromQueue);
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

  const getFileFromS3 = async ({ bucketName, key }) => {
    try {
      return await S3.getObject({ Bucket: bucketName, Key: key }).promise();
    } catch (err) {
      logger.error(err);
      throw err;
    }
  };

  const getPresignedURL = (key, opts) => S3.getSignedUrl('getObject', { Key: key, Bucket: opts.bucketName, Expires: opts.expires });

  return {
    sendToQueue,
    registerSQSPooling,
    uploadLargeFileToS3,
    getFileFromS3,
    getPresignedURL,
  };
};
