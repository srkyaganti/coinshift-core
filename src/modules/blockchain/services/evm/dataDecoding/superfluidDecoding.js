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
  }) => {
    const isSupported = async ({ contractAddress, networkId }) => {
      const isNetworkSupported = Object.keys(STREAMING).includes(networkId);

      if (!isNetworkSupported) {
        return false;
      }

      const isSuperfluidContract = Object.values(STREAMING[networkId]).includes(contractAddress);
      const superToken = await superTokenRepository.findBy(['decimal'], { address: contractAddress, networkId });

      return !(!isSuperfluidContract && !superToken);
    };

    const decodeSuperToken = async ({ superToken, encodedData, contractAddress }) => {
      try {
        abiDecoder.addABI(superTokenAbi);
        const decodedData = abiDecoder.decodeMethod(encodedData);

        if (!decodedData) {
          return { success: false };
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
                token: { address: contractAddress, decimal: superToken.get({ plain: true }).decimal },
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
                token: { address: contractAddress, decimal: superToken.get({ plain: true }).decimal },
              },
            };
          case 'approve':
            return {
              success: true,
              data: {
                type: TRANSACTION.OPERATIONS.SUPER_TOKEN_APPROVE,
                to: params[0].value,
                amount: Number(params[1].value),
                token: { address: contractAddress, decimal: superToken.get({ plain: true }).decimal },
              },
            };
          case 'increaseAllowance':
            return {
              success: true,
              data: {
                type: TRANSACTION.OPERATIONS.SUPER_TOKEN_INCREASE_ALLOWANCE,
                to: params[0].value,
                amount: Number(params[1].value),
                token: { address: contractAddress, decimal: superToken.get({ plain: true }).decimal },
              },
            };
          case 'decreaseAllowance':
            return {
              success: true,
              data: {
                type: TRANSACTION.OPERATIONS.SUPER_TOKEN_DECREASE_ALLOWANCE,
                to: params[0].value,
                amount: Number(params[1].value),
                token: { address: contractAddress, decimal: superToken.get({ plain: true }).decimal },
              },
            };
          default:
            return { success: false };
        }
      } catch (error) {
        console.log(error);
        return { success: false };
      }
    };

    const decodeCfa = async ({ superToken, encodedData, contractAddress, networkId }) => {
      try {
        abiDecoder.addABI(cfaABI);
        const decodedData = abiDecoder.decodeMethod(encodedData);

        if (!decodedData) {
          return { success: false };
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
            return { success: false };
        }
      } catch (error) {
        console.log(error);
        return { success: false };
      }
    };

    const decode = async ({ value, encodedData, contractAddress, networkId }) => {
      const superToken = await superTokenRepository.findBy(['symbol', 'decimal'], {
        address: contractAddress,
        networkId,
      });
      if (superToken) {
        return decodeSuperToken({ superToken, value, encodedData, contractAddress, networkId });
      }

      if (STREAMING[networkId].cfaAddress === contractAddress) {
        return decodeCfa({ superToken, value, encodedData, contractAddress, networkId });
      }

      return { success: false };
    };

    return { decode, isSupported };
  }
);
