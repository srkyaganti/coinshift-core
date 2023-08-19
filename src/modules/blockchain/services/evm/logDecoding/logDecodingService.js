const { define } = require('src/containerHelper');
const abiDecoder = require('abi-decoder');
const _ = require('lodash');

module.exports = define(
  'logDecodingService',
  ({
    logger,
    networkContractAbiService,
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

    const decodeErc20Operation = async ({ networkId, address, log, token }) => {
      switch (log.topics[0]) {
        case ERC20_TRANSFER: {
          const [, from, to] = log.topics;
          const value = bigNumber.toFixed(bigNumber.wrap(log.data).div(bigNumber.pow(10, token.decimal)), token.decimal);
          return {
            type: from === address ? constants.TRANSACTION.OPERATIONS.ERC20_OUTGOING : constants.TRANSACTION.OPERATIONS.ERC20_INCOMING,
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
              amount: value.toFixed(token.decimal),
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

    const decodeSuperTokenOperation = async ({ networkId, address, log, superToken, erc20Token }) => {
      const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
      const { cfaAddress } = constants.STREAMING[networkId];
      const cfaContract = new web3RpcInstance.eth.Contract(evm.constantFlowAgreement, cfaAddress);

      const prevFlowRate = bigNumber.wrap(
        await cfaContract.methods.getFlow(superToken.address, address, `0x${log.topics[2].slice(-40)}`).call({}, log.blockNumber - 1)
      );
      const decodedLog = abiDecoder.decodeLogs([log]);
      const currentFlowRate = bigNumber.wrap(decodedLog[0].events[3].value);
      const zeroFlowRate = bigNumber.wrap(0);

      // if prevFlowRate = 0 and currentFlowRate > 0 - stream started
      // if prevFlowRate > 0 and currentFlowRate > 0 - stream updated
      // if prevFlowRate > 0 and currentFlowRate = 0 - stream stopped

      // TODO: take this from indexer codebase CFAV1OperationBuilder
      if (prevFlowRate.isZero() && currentFlowRate.isGreaterThan(zeroFlowRate)) {
        const value = bigNumber.toFixed(currentFlowRate.div(bigNumber.pow(10, superToken.decimal)), superToken.decimal);
        return {
          type: constants.TRANSACTION.OPERATIONS.SUPER_TOKEN_OUTGOING_STREAM,
          details: {
            to: `0x${log.topics[2].slice(-40)}`,
            token: {
              name: superToken.name,
              symbol: superToken.symbol,
              address: superToken.address,
              logoUrl: superToken.logoUrl,
              decimals: superToken.decimal,
              networkId,
            },
            amount: value.toFixed(superToken.decimal),
            fiatBalance: 0, // TODO: to be implemented
            fiatConversion: '0', // TODO: to be implemented
          },
        };
      }

      if (prevFlowRate.isGreaterThan(zeroFlowRate) && currentFlowRate.isGreaterThan(zeroFlowRate)) {

      }



    };

    const decodeGnosisSafeOperation = async ({ networkId, log }) => {
      switch (log.topics[0]) {
        case ADDED_OWNER: {
          // const owner = `0x${log.data.slice(-40)}`;
          // const metaInfo = {
          //   version: "V1",
          //   newOwner: owner,
          //   newThreshold: 1, // TODO: to be implemented
          //   oldThreshold: 1, // TODO: to be implemented
          //   newOwnersCount: 1, // TODO: to be implemented
          //   oldOwnersCount: 1, // TODO: to be implemented
          // };
          // return {
          //   type: constants.TRANSACTION.OPERATIONS.ADD_OWNER,
          //   details: {
          //     owner,
          //     metaInfo
          //   },
          //   metaInfo,
          // };
          return null;
        }
        case CHANGED_THRESHOLD: {
          // TODO: to be implemented
          return null;
        }
        case REMOVED_OWNER: {
          // TODO: to be implemented
          return null;
        }
        case SAFE_RECEIVED: {
          const nativeToken = nativeTokenUtilService.getNativeTokenInfo(networkId);
          const value = bigNumber.toFixed(bigNumber.wrap(log.data).div(bigNumber.pow(10, nativeToken.decimal)), nativeToken.decimal);
          return {
            type: constants.TRANSACTION.OPERATIONS.ERC20_INCOMING,
            details: {
              to: log.topics[1],
              token: {
                name: nativeToken.name,
                symbol: nativeToken.symbol,
                address: nativeToken.address,
                logoUrl: nativeToken.logoUrl,
                decimals: nativeToken.decimal,
                networkId,
              },
              amount: value.toFixed(nativeToken.decimal),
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

    const decodeTransactionLogs = async ({ networkId, address, logs }) => {
      // const decodedLogs = abiDecoder.decodeLogs(logs);
      //
      // if (decodedLogs.length === 0) {
      //   return [];
      // }

      const erc20Tokens = await networkTokenRepository.findAllBy(
        ['id', 'networkId', 'address', 'name', 'symbol', 'decimal', 'logoUrl', 'priceSourceId'],
        { networkId },
        { raw: true }
      );
      const erc20AddressMap = _.keyBy(erc20Tokens, 'address');
      const erc20Addresses = new Set(Object.keys(erc20AddressMap));
      const erc20IdMap = _.keyBy(erc20Tokens, 'id');

      let superTokens = await superTokenRepository.findAllBy(['networkTokenId', 'address', 'name', 'symbol', 'decimal'], {}, { raw: true });
      superTokens = superTokens.filter(({ networkTokenId }) => erc20IdMap[networkTokenId].networkId === networkId);
      const superTokenAddressMap = _.keyBy(superTokens, 'address');
      const superTokenAddresses = new Set(Object.keys(superTokenAddressMap));

      const transformedOperations = await Promise.all(
        logs.map(async (log) => {
          if (
            erc20Addresses.has(log.address) &&
            log.topics[0] === ERC20_TRANSFER &&
            [`0x${log.topics[1].slice(-40)}`, `0x${log.topics[2].slice(-40)}`].includes(address)
          ) {
            return decodeErc20Operation({ log, token: erc20AddressMap[log.address] });
          }

          if (
            networkId === 137 &&
            log.address === constants.STREAMING[networkId].cfaAddress &&
            log.topics[0] === CFA_FLOW_UPDATED &&
            superTokenAddresses.has(log.topics[1]) &&
            `0x${log.topics[1].slice(-40)}` === address
          ) {
            return decodeSuperTokenOperation({
              log,
              superToken: superTokenAddressMap[log.address],
              erc20Token: erc20IdMap[superTokenAddressMap[log.topics[1]].networkTokenId],
            });
          }

          if (log.address === address) {
            return decodeGnosisSafeOperation({ networkId, log });
          }

          return null;
        })
      );

      return transformedOperations.filter((item) => item !== null);
    };

    return { decodeTransactionLogs };
  }
);
