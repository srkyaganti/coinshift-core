const AWS = require('aws-sdk');
const { SQSClient, DeleteMessageCommand, SendMessageBatchCommand, ReceiveMessageCommand } = require('@aws-sdk/client-sqs');
const chunk = require('lodash/chunk');

module.exports = ({ utils, config, logger }) => {
  AWS.config.update({ region: config.awsRegion });
  const S3 = new AWS.S3();
  const sqsClient = new SQSClient({ region: config.awsRegion });

  const sendMessagesToQueue = async ({ queueUrl, messages }) => {
    const entries = messages.map((message) => ({
      Id: utils.getUUID(),
      MessageBody: JSON.stringify(message),
    }));

    const chunkedEntries = chunk(entries, 10);
    for (const entriesChunk of chunkedEntries) {
      const params = { Entries: entriesChunk, QueueUrl: queueUrl };
      await sqsClient.send(new SendMessageBatchCommand(params));
    }
  };

  const deleteMsgFromSQS = async (deleteParams) => {
    try {
      await sqsClient.send(new DeleteMessageCommand(deleteParams));
      logger.info(`Deleted ${JSON.stringify(deleteParams)} successful`);
    } catch (error) {
      logger.error(`Failed To delete ${JSON.stringify(deleteParams)}`, error);
    }
  };

  const POLL_TIMEOUT = 1000;

  const pollMessageFromQueue = async ({ queueUrl, callback }) => {
    try {
      logger.info(`Polling message from ${queueUrl}`);

      const receiveMessageCommand = new ReceiveMessageCommand({
        AttributeNames: ['SentTimestamp'],
        MaxNumberOfMessages: 10,
        MessageAttributeNames: ['All'],
        QueueUrl: queueUrl,
        WaitTimeSeconds: 5,
        VisibilityTimeout: 60,
      });

      const data = await sqsClient.send(receiveMessageCommand);

      if (!data || !data.Messages || !data.Messages.length) {
        logger.info(`No messages found in ${queueUrl}`);
        setTimeout(() => {
          pollMessageFromQueue({ queueUrl, callback });
        }, POLL_TIMEOUT);
        return;
      }

      for (const { ReceiptHandle, Body } of data.Messages) {
        try {
          // Parse message body
          const messageBody = JSON.parse(Body);

          // Process message
          await callback(messageBody);

          // Delete message from queue
          const deleteParams = { QueueUrl: queueUrl, ReceiptHandle };
          await deleteMsgFromSQS(deleteParams);
        } catch (error) {
          logger.error(`Failed to process message ${JSON.stringify(Body)}`, error);
        }
      }
      setTimeout(() => {
        pollMessageFromQueue({ queueUrl, callback });
      }, POLL_TIMEOUT);
    } catch (error) {
      logger.error(`Failed to poll message from ${queueUrl}`, error);
      setTimeout(() => {
        pollMessageFromQueue({ queueUrl, callback });
      }, POLL_TIMEOUT);
    }
  };

  const registerSQSPolling = async ({ queueUrl, callback }) => {
    try {
      setImmediate(() => {
        pollMessageFromQueue({ queueUrl, callback });
      });
      logger.info(`Registered polling for ${queueUrl}`);
    } catch (error) {
      logger.error(`Failed to register polling for ${queueUrl}`, error);
      throw error;
    }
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
    sendMessagesToQueue,
    registerSQSPolling,
    uploadLargeFileToS3,
    getFileFromS3,
    getPresignedURL,
  };
};
