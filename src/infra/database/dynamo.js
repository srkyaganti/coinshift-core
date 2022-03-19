const dynamo = require('dynamodb');
const Joi = require('joi');

module.exports = ({ config, modelLoader }) => {
  dynamo.AWS.config.update(config.aws.dynamodb);
  const models = modelLoader.loadDynamoModels(dynamo, Joi);
  return { ...models, dynamo };
};
