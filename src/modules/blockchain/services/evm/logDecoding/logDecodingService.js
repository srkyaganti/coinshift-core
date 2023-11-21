const { define } = require('src/containerHelper');
const abiDecoder = require('abi-decoder');
const _ = require('lodash');
const { Op } = require('sequelize');

module.exports = define(
  'logDecodingService',
  ({
    abis: { evm },
    config,
    gnosisAssets: {
      latest: {
        multiSend: { abi: multiSendAbi },
        gnosisSafeL2: { abi: gnosisSafeL2Abi },
        proxyFactory: { abi: proxyFactoryAbi },
      },
    },
    bigNumber,
    constants,
    networkTokenRepository,
    superTokenRepository,
    nativeTokenUtilService,
    web3,
    date,
    coinGeckoApiIntegrationService,
  }) => {
    abiDecoder.addABI(evm.erc20);
    abiDecoder.addABI(evm.constantFlowAgreement);
    abiDecoder.addABI(multiSendAbi);
    abiDecoder.addABI(gnosisSafeL2Abi);
    abiDecoder.addABI(proxyFactoryAbi);

    const ERC20_TRANSFER = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef'; // Transfer(address,address,uint256)
    const CFA_FLOW_UPDATED = '0x57269d2ebcccecdcc0d9d2c0a0b80ead95f344e28ec20f50f709811f209d4e0e'; // FlowUpdated(address,address,address,int96,int256,int256,bytes)
    const ADDED_OWNER = '0x9465fa0c962cc76958e6373a993326400c1c94f8be2fe3a952adfa7f60b2ea26'; // AddOwner(address)
    const CHANGED_THRESHOLD = '0x610f7ff2b304ae8903c3de74c60c6ab1f7d6226b3f52c5161905bb5ad4039c93'; // ChangeThreshold(uint256)
    const REMOVED_OWNER = '0xf8d49fc529812e9a7c5c50e69c20f0dccc0db8fa95c98bc58cc9a4f1c1299eaf'; // RemoveOwner(address)
    const SAFE_RECEIVED = '0x3d0ce9bfc3ed7d6862dbb28b2dea94561fe714a1b4d019aa8af39730d1ad7c3d'; // SafeReceived(address,uint256)

    const TYPES_REQUIRING_PRICE = [constants.TRANSACTION.OPERATIONS.ERC20_INCOMING, constants.TRANSACTION.OPERATIONS.ERC20_OUTGOING];

    const getTokenPrices = async ({ tokenIds, blockTimestamp }) =>
      Promise.all(
        tokenIds.map((tokenId) =>
          coinGeckoApiIntegrationService.getHistoricPrice({
            sourceId: tokenId,
            timestampInMs: blockTimestamp,
          })
        )
      );

    const decodeErc20Operation = async ({ networkId, address, log, token }) => {
      switch (log.topics[0]) {
        case ERC20_TRANSFER: {
          let [, from, to] = log.topics;
          from = `0x${from.slice(-40)}`.toLowerCase();
          to = `0x${to.slice(-40)}`.toLowerCase();

          const value = bigNumber.toFixed(bigNumber.wrap(log.data).div(bigNumber.pow(10, token.decimal)), token.decimal);
          return {
            type: from === address ? constants.TRANSACTION.OPERATIONS.ERC20_OUTGOING : constants.TRANSACTION.OPERATIONS.ERC20_INCOMING,
            transactionOperationId: `${constants.TRANSACTION.OPERATION_SOURCES.LOGS}#${log.logIndex}`,
            details: {
              to: from === address ? to : from,
              token: {
                name: token.name,
                symbol: token.symbol,
                address: token.address,
                logoUrl: token.logoUrl,
                decimals: token.decimal,
                networkId,
              },
              amount: value,
              fiatBalance: 0, // TODO: to be implemented
              fiatConversion: '0', // TODO: to be implemented
            },
          };
        }
        default: {
          return null;
        }
      }
    };

    const getFlowType = (previousFlowRate, currentFlowRate) => {
      const zeroFlowRate = bigNumber.wrap(0);
      // TODO: convert this to bignumber checks
      if (previousFlowRate === zeroFlowRate && currentFlowRate > zeroFlowRate) {
        return 'create';
      }
      if (previousFlowRate > zeroFlowRate && currentFlowRate === zeroFlowRate) {
        return 'delete';
      }
      return 'update';
    };

    const getSuperfluidOperationType = (flowType) => {
      switch (flowType) {
        case 'create':
          return constants.TRANSACTION.OPERATIONS.SUPER_TOKEN_OUTGOING_STREAM;
        case 'delete':
          return constants.TRANSACTION.OPERATIONS.SUPER_TOKEN_STOP_STREAM;
        case 'update':
          return constants.TRANSACTION.OPERATIONS.SUPER_TOKEN_UPDATE_STREAM;
        default:
          return null;
      }
    };

    const decodeSuperTokenOperation = async ({ networkId, address, log, superToken, token }) => {
      const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
      const { cfaAddress } = constants.STREAMING[networkId];
      const cfaContract = new web3RpcInstance.eth.Contract(evm.constantFlowAgreement, cfaAddress);
      const receiver = `0x${log.topics[2].slice(-40)}`.toLowerCase();

      const prevFlowRate = bigNumber.wrap(await cfaContract.methods.getFlow(superToken.address, address, receiver).call({}, log.blockNumber - 1));
      const decodedLog = abiDecoder.decodeLogs([log]);
      const currentFlowRate = bigNumber.wrap(decodedLog[0].events[3].value);

      const superTokenInfo = {
        address: superToken.address,
        symbol: superToken.symbol,
        decimal: superToken.decimal,
        logoUrl: token.logoUrl,
      };

      const tokenInfo = {
        symbol: token.symbol,
        address: token.address,
        decimal: token.decimal,
        logoUrl: token.logoUrl,
      };

      const flowType = getFlowType(prevFlowRate, currentFlowRate);
      const type = getSuperfluidOperationType(flowType);

      return {
        transactionOperationId: `${constants.TRANSACTION.OPERATION_SOURCES.LOGS}#${log.logIndex}`,
        type,
        details: {
          to: receiver,
          flowRate: currentFlowRate.toString(),
          flowType,
          token: tokenInfo,
          superToken: superTokenInfo,
        },
        stream_payout: {
          sender: address,
          receiver,
          tokenAddress: superToken.address,
          isActive: flowType !== 'delete',
          startStreamTimeStamp: flowType !== 'delete' ? date.timestampToDate(log.timestamp) : null,
          // TODO: other fields to be implemented/evaluated
        },
      };
    };

    const decodeGnosisSafeOperation = async ({ networkId, log }) => {
      switch (log.topics[0]) {
        case ADDED_OWNER:
        case CHANGED_THRESHOLD:
        case REMOVED_OWNER: {
          // TODO: to be implemented
          return null;
        }
        case SAFE_RECEIVED: {
          const nativeToken = nativeTokenUtilService.getNativeTokenInfo(networkId);
          const value = bigNumber.toFixedWithDecimals(bigNumber.wrap(log.data).div(bigNumber.pow(10, nativeToken.decimal)), nativeToken.decimal);
          return {
            type: constants.TRANSACTION.OPERATIONS.ERC20_INCOMING,
            transactionOperationId: `${constants.TRANSACTION.OPERATION_SOURCES.LOGS}#${log.logIndex}`,
            details: {
              to: `0x${log.topics[1].slice(-40)}`,
              token: {
                name: nativeToken.name,
                symbol: nativeToken.symbol,
                address: nativeToken.address,
                logoUrl: nativeToken.logoUrl,
                decimals: nativeToken.decimal,
                networkId,
              },
              amount: value,
              fiatBalance: 0, // TODO: to be implemented
              fiatConversion: '0', // TODO: to be implemented
            },
          };
        }
        default: {
          return null;
        }
      }
    };

    const getTransactionOperations = async ({ networkId, address, logs, blockTimestamp }) => {
      address = address.toLowerCase();

      const erc20Tokens = await networkTokenRepository.findAllBy(
        ['id', 'networkId', 'address', 'name', 'symbol', 'decimal', 'logoUrl', 'priceSourceId'],
        { networkId },
        { raw: true }
      );
      erc20Tokens.forEach((token) => {
        token.address = token.address.toLowerCase();
      });

      const erc20AddressMap = _.keyBy(erc20Tokens, 'address');
      const erc20Addresses = new Set(Object.keys(erc20AddressMap));
      const erc20IdMap = _.keyBy(erc20Tokens, 'id');

      let superTokens = await superTokenRepository.findAllBy(['networkTokenId', 'address', 'name', 'symbol', 'decimal'], {}, { raw: true });
      superTokens = superTokens.filter(({ networkTokenId }) => erc20IdMap[networkTokenId]?.networkId === networkId);
      const superTokenAddressMap = _.keyBy(superTokens, 'address');
      const superTokenAddresses = new Set(Object.keys(superTokenAddressMap));

      let transformedOperations = await Promise.all(
        logs.map(async (log) => {
          log.address = log.address.toLowerCase();
          log.topics.forEach((topic, index) => {
            log.topics[index] = topic.toLowerCase();
          });
          log.data = log.data.toLowerCase();

          if (
            erc20Addresses.has(log.address) &&
            log.topics[0] === ERC20_TRANSFER &&
            [`0x${log.topics[1].slice(-40)}`, `0x${log.topics[2].slice(-40)}`].includes(address)
          ) {
            return decodeErc20Operation({ networkId, address, log, token: erc20AddressMap[log.address] });
          }

          if (
            networkId === 137 &&
            log.address === constants.STREAMING[networkId].cfaAddress &&
            log.topics[0] === CFA_FLOW_UPDATED &&
            superTokenAddresses.has(`0x${log.topics[1].slice(-40)}`) &&
            `0x${log.topics[2].slice(-40)}` === address
          ) {
            return decodeSuperTokenOperation({
              networkId,
              address,
              log,
              superToken: superTokenAddressMap[`0x${log.topics[1].slice(-40)}`],
              erc20Token: erc20IdMap[superTokenAddressMap[`0x${log.topics[1].slice(-40)}`].networkTokenId],
            });
          }

          if (log.address === address) {
            return decodeGnosisSafeOperation({ networkId, log });
          }

          return null;
        })
      );

      transformedOperations = transformedOperations.filter((item) => item !== null);

      const operationsRequiringTokenPrice = transformedOperations.filter(({ type }) => TYPES_REQUIRING_PRICE.includes(type));

      const tokenAddresses = operationsRequiringTokenPrice.map(({ details }) => details.token.address.toLowerCase());
      let tokenIds = tokenAddresses
        .filter((e) => !!erc20AddressMap[e])
        .map((e) => erc20AddressMap[e]?.priceSourceId)
        .filter((e) => !!e);
      // add native token price
      const nativeTokenInfo = nativeTokenUtilService.getNativeTokenInfo(networkId);
      tokenIds.push(nativeTokenInfo.priceSourceId);
      tokenIds = _.uniq(tokenIds);

      const tokenPrices = await getTokenPrices({ tokenIds, blockTimestamp });
      // apply token prices to operations

      operationsRequiringTokenPrice.forEach((op) => {
        const tokenInfo = erc20AddressMap[op.details.token.address.toLowerCase()];
        if (tokenInfo && tokenInfo?.priceSourceId) {
          const tokenPriceIndex = tokenIds.indexOf(tokenInfo.priceSourceId);
          const fiatPrice = bigNumber.wrap(tokenPrices[tokenPriceIndex] ?? 0);
          const amount = bigNumber.wrap(op.details.amount);
          op.details.fiatConversion = fiatPrice.toString();
          op.details.fiatBalance = amount.times(fiatPrice).toString();
        }

        if (nativeTokenInfo.address.toLowerCase() === op.details.token.address.toLowerCase()) {
          const tokenPriceIndex = tokenIds.indexOf(nativeTokenInfo.priceSourceId);
          const fiatPrice = bigNumber.wrap(tokenPrices[tokenPriceIndex] ?? 0);
          const amount = bigNumber.wrap(op.details.amount);
          op.details.fiatConversion = fiatPrice.toString();
          op.details.fiatBalance = amount.times(fiatPrice).toString();
        }
      });

      return transformedOperations;
    };

    return { getTransactionOperations };
  }
);
