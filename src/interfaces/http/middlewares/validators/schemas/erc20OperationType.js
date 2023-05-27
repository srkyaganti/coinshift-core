const joi = require('joi');
const { ERC20_OPERATION_TYPE } = require('src/constants');
const { networkIds, networkTypes } = require('../../../../../constants/supportedNetworks');

const erc20OperationTypeSchema = joi.object({
  transactionOperationId: joi.string().required(),
  transactionId: joi.string().required(),
  networkId: joi.number().required().valid(networkIds[networkTypes.EVM]),
  type: joi.string().required().valid(Object.values(ERC20_OPERATION_TYPE)),
  sourceAccountAddress: joi.string().required(),
  to: joi.string().required(),
  from: joi.string().required(),
  amount: joi.number().precision(8).required(),
  fiatBalance: joi.number().precision(4).required(),
  fiatConversion: joi.number().precision(4).required(),
  tokenAddress: joi.string().required(),
  tokenSymbol: joi.string().required(),
  logoURL: joi.string().required(),
});

const validateTransaction = (transaction) => erc20OperationTypeSchema.validate(transaction);

module.exports = validateTransaction;
