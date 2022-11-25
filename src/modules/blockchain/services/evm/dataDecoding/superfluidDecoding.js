const { define } = require('src/containerHelper');
const abiDecoder = require('abi-decoder');

module.exports = define(
  'evmSuperfluidDecodingService',
  ({
    abis: {
      evm: { superToken: superTokenAbi, constantFlowAgreement: cfaABI },
    },
    constants: { TRANSACTION, STREAMING },
    superTokenRepository,
    evmCoreDecodingService,
  }) => {
    const isSupported = async ({ to, networkId }) => {
      const isNetworkSupported = Object.keys(STREAMING).includes(networkId);

      if (!isNetworkSupported) {
        return { result: false, info: null };
      }

      const isSuperfluidContract = Object.values(STREAMING[networkId]).includes(to);
      const superToken = await superTokenRepository.findBy(['decimal'], { address: to, networkId });
      const result = !(!isSuperfluidContract && !superToken);
      return { result, info: superToken };
    };

    const decodeSuperToken = async ({ superToken, encodedData, to }) => {
      abiDecoder.addABI(superTokenAbi);
      const decodedData = abiDecoder.decodeMethod(encodedData);

      if (!decodedData) {
        throw new Error(`Contract is SuperFluid but we are not able to decode the data.`);
      }

      const { name, params } = decodedData;

      switch (name) {
        case 'transfer':
          return {
            success: true,
            data: {
              type: TRANSACTION.OPERATIONS.SUPER_TOKEN_TRANSFER,
              to: params[0].value,
              amount: Number(params[1].value),
              token: { address: to, decimal: superToken.get({ plain: true }).decimal },
            },
          };
        case 'transferFrom':
          return {
            success: true,
            data: {
              type: TRANSACTION.OPERATIONS.SUPER_TOKEN_TRANSFER_FROM,
              from: params[0].value,
              to: params[1].value,
              amount: Number(params[2].value),
              token: { address: to, decimal: superToken.get({ plain: true }).decimal },
            },
          };
        case 'approve':
          return {
            success: true,
            data: {
              type: TRANSACTION.OPERATIONS.SUPER_TOKEN_APPROVE,
              to: params[0].value,
              amount: Number(params[1].value),
              token: { address: to, decimal: superToken.get({ plain: true }).decimal },
            },
          };
        case 'increaseAllowance':
          return {
            success: true,
            data: {
              type: TRANSACTION.OPERATIONS.SUPER_TOKEN_INCREASE_ALLOWANCE,
              to: params[0].value,
              amount: Number(params[1].value),
              token: { address: to, decimal: superToken.get({ plain: true }).decimal },
            },
          };
        case 'decreaseAllowance':
          return {
            success: true,
            data: {
              type: TRANSACTION.OPERATIONS.SUPER_TOKEN_DECREASE_ALLOWANCE,
              to: params[0].value,
              amount: Number(params[1].value),
              token: { address: to, decimal: superToken.get({ plain: true }).decimal },
            },
          };
        default:
          return null;
      }
    };

    const decodeCfa = async ({ superToken, encodedData, to, networkId }) => {
      abiDecoder.addABI(cfaABI);
      const decodedData = abiDecoder.decodeMethod(encodedData);

      if (!decodedData) {
        throw new Error(`Contract is SuperFluid CFA but we are not able to decode the data.`);
      }

      const { name, params } = decodedData;

      const superTokenPlain = superToken.get({ plain: true });

      // TODO: add commented fields wherever required
      switch (name) {
        case 'createFlow':
          return {
            success: true,
            data: {
              type: TRANSACTION.OPERATIONS.SUPER_TOKEN_OUTGOING_STREAM,
              to: params[1].value,
              // amount,
              token: {
                address: params[0].value,
                decimal: superTokenPlain?.decimal,
                symbol: superTokenPlain?.symbol,
              },
              networkId,
              // metaInfo,
              flowRate: Number(params[2].value),
              // flowType,
              // interval,
            },
          };
        case 'updateFlow':
          return {
            success: true,
            data: {
              type: TRANSACTION.OPERATIONS.SUPER_TOKEN_UPDATE_STREAM,
              to: params[1].value,
              // amount,
              token: {
                address: params[0].value,
                decimal: superTokenPlain?.decimal,
                symbol: superTokenPlain?.symbol,
              },
              networkId,
              // metaInfo,
              flowRate: Number(params[2].value),
              // flowType,
              // interval,
            },
          };
        case 'deleteFlow':
          return {
            success: true,
            data: {
              type: TRANSACTION.OPERATIONS.SUPER_TOKEN_STOP_STREAM,
              from: params[1].value,
              to: params[2].value,
              // amount,
              token: {
                address: params[0].value,
                decimal: superTokenPlain?.decimal,
                symbol: superTokenPlain?.symbol,
              },
              networkId,
              // metaInfo,
              // flowRate,
              // flowType,
              // interval,
            },
          };
        default:
          return null;
      }
    };

    const decode = async ({ to, value, encodedData, networkId, from }) => {
      const isSupportedRes = await isSupported({ to, value, encodedData, networkId, from });
      if (!isSupportedRes.result) {
        return null;
      }

      const superToken = await superTokenRepository.findAll(['symbol', 'decimal'], {
        address: to,
        networkId,
      });

      if (superToken) {
        return decodeSuperToken({ superToken, value, encodedData, to, networkId });
      }

      if (STREAMING[networkId].cfaAddress === to) {
        return decodeCfa({ superToken, value, encodedData, to, networkId });
      }

      throw new Error(`SuperFluid did not match decoding path.`);
    };

    return { decode, isSupported };
  }
);
