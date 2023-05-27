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

/**
 * [
 *   // ERC20_OUTGOING
 *   {
 *     "to": "0xfc5f4b86952C10Ae3A03eEf082D3E498803da96d",
 *     "token": {
 *       "symbol": "IONX",
 *       "address": "0x02D3A27Ac3f55d5D91Fb0f52759842696a864217",
 *       "logoUrl": "https://assets.coingecko.com/coins/images/15836/large/DrKjSQMH_400x400.png?1622080222",
 *       "networkId": 1
 *     },
 *     "amount": "111111",
 *     "fiatBalance": "5875.883013"
 *   },
 *   //   ERC20_INCOMING
 *   {
 *     "to": "0xB08E3e7cc815213304d884C88cA476ebC50EaAB2",
 *     "token": {
 *       "symbol": "MANA",
 *       "address": "0xA1c57f48F0Deb89f569dFbE6E2B7f46D33606fD4",
 *       "logoUrl": "https://assets.coingecko.com/coins/images/878/large/decentraland-mana.png?1550108745",
 *       "networkId": 137
 *     },
 *     "amount": 0.025,
 *     "fiatBalance": 0,
 *     "fiatConversion": 0
 *   }
 * ]
 */
