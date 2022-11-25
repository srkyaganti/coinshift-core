const { define } = require('src/containerHelper');
const abiDecoder = require('abi-decoder');

module.exports = define(
  'evmAaveDecodingService',
  ({
    networkTokenService,
    abis: {
      evm: {
        aave: { aaveImplV3, aavePoolV2, aaveWrappedTokenGatewayV3, aaveWrappedTokenGatewayV2 },
      },
    },
    constants: { TRANSACTION },
    evmCoreDecodingService,
  }) => {
    const networkIdAddressMapping = {
      1: {
        '0x7d2768de32b0b80b7a3454c06bdac94a69ddc7a9': { abi: aavePoolV2, contractName: 'Aave: Lending Pool V2' }, // ProxyForPool
        '0xc6845a5c768bf8d7681249f8927877efda425baf': { abi: aavePoolV2, contractName: 'Aave: Lending Pool V2' },
        '0xeffc18fc3b7eb8e676dac549e0c693ad50d1ce31': { abi: aaveWrappedTokenGatewayV2, contractName: 'WrappedTokenGatewayV2' },
      },
      5: {},
      10: { '0x794a61358d6845594f94dc1db02a252b5b4814ad': { abi: aaveImplV3, contractName: 'Aave: Pool V3' } },
      56: {},
      100: {},
      137: {
        '0x794a61358d6845594f94dc1db02a252b5b4814ad': { abi: aaveImplV3, contractName: 'Aave: Pool V3' },
        '0x8dff5e27ea6b7ac08ebfdf9eb090f32ee9a30fcf': { abi: aavePoolV2, contractName: 'Aave: Lending Pool V2' },
        '0x1e4b7a6b903680eab0c5dabcb8fd429cd2a9598c': { abi: aaveWrappedTokenGatewayV3, contractName: 'WrappedTokenGatewayV3' },
        '0xaebf56223f044a73a513fad7e148a9075227ed9b': { abi: aaveWrappedTokenGatewayV2, contractName: 'WrappedTokenGatewayV2' },
      },
      42161: { '0x794a61358d6845594f94dc1db02a252b5b4814ad': { abi: aaveImplV3, contractName: 'Aave: Pool V3' } },
      43114: { '0x794a61358d6845594f94dc1db02a252b5b4814ad': { abi: aaveImplV3, contractName: 'Aave: Pool V3' } },
    };

    const isSupported = async ({ to, networkId }) => {
      const foundContract = networkIdAddressMapping[networkId]?.[to.toLowerCase()];
      return { result: !!foundContract, info: foundContract };
    };

    const buildMetaInfo = async ({ to, value, encodedData, networkId, from }, { name, params }, { contractName }) => {
      switch (name) {
        case 'supply': {
          const asset = params[0].value;
          const assetInfo = await networkTokenService.findBy(['address', 'name', 'symbol', 'decimal'], { address: asset, networkId });

          return !!assetInfo
            ? {
                type: 'AAVE_SUPPLY',
                contractName,
                asset: assetInfo,
                amount: Number(params[1].value) / 10 ** assetInfo.decimal,
                onBehalfOf: params[2].value,
                referralCode: params[3].value,
              }
            : null;
        }
        case 'withdraw': {
          const asset = params[0].value;
          const assetInfo = await networkTokenService.findBy(['address', 'name', 'symbol', 'decimal'], { address: asset, networkId });

          return !!assetInfo
            ? {
                type: 'AAVE_WITHDRAW',
                contractName,
                asset: assetInfo,
                amount: Number(params[1].value) / 10 ** assetInfo.decimal,
                to: params[2].value,
              }
            : null;
        }
        case 'deposit': {
          const asset = params[0].value;
          const assetInfo = await networkTokenService.findBy(['address', 'name', 'symbol', 'decimal'], { address: asset, networkId });

          return !!assetInfo
            ? {
                type: 'AAVE_WITHDRAW',
                contractName,
                asset: assetInfo,
                amount: Number(params[1].value) / 10 ** assetInfo.decimal,
                onBehalfOf: params[2].value,
                referralCode: params[3].value,
              }
            : null;
        }
        case 'borrow': {
          const asset = params[0].value;
          const assetInfo = await networkTokenService.findBy(['address', 'name', 'symbol', 'decimal'], { address: asset, networkId });

          return !!assetInfo
            ? {
                type: 'AAVE_BORROW',
                contractName,
                asset: assetInfo,
                amount: Number(params[1].value) / 10 ** assetInfo.decimal,
                interestRateMode: params[2].value,
                referralCode: params[3].value,
                onBehalfOf: params[4].value,
              }
            : null;
        }
        case 'depositETH': {
          return {
            type: 'AAVE_DEPOSIT_ETH',
            contractName,
            ethAmount: Number(value) / 10 ** 18,
            depotsitTo: params[0].value,
            onBehalfOf: params[1].value,
            referralCode: params[2].value,
          };
        }
        case 'withdrawETH': {
          return {
            type: 'AAVE_WITHDRAW_ETH',
            contractName,
            withdrawFrom: params[0].value,
            amount: Number(params[1].value) / 10 ** 18,
            to: params[2].value,
          };
        }
        case 'borrowETH': {
          return {
            type: 'AAVE_BORROW_ETH',
            contractName,
            borrowFrom: params[0].value,
            amount: Number(params[1].value) / 10 ** 18,
            interesRateMode: params[2].value,
            referralCode: params[3].value,
          };
        }
        case 'repayETH': {
          return {
            type: 'AAVE_REPAY_ETH',
            contractName,
            repayTo: params[0].value,
            amount: Number(params[1].value) / 10 ** 18,
            rateMode: params[2].value,
            onBehalfOf: params[3].value,
          };
        }
        default:
          return null;
      }
    };

    const decode = async ({ to, value, encodedData, networkId, from }) => {
      const isSupportedRes = await isSupported({ to, value, encodedData, networkId, from });
      if (!isSupportedRes.result) {
        return null;
      }
      const contractInfo = isSupportedRes.info;
      abiDecoder.addABI(contractInfo.abi);

      const decodedData = abiDecoder.decodeMethod(encodedData);
      const { name, params } = decodedData;
      const metaInfo = await buildMetaInfo({ to, value, encodedData, networkId, from }, { name, params }, contractInfo);
      const response = evmCoreDecodingService.responseBuilder({ to, value, encodedData, networkId, from }, decodedData, metaInfo, null);
      return response;
    };

    return { decode, isSupported };
  }
);
