const { define } = require('src/containerHelper');
const { MultiCall } = require('eth-multicall');
const semver = require('semver');
const retry = require('async-retry');
const _ = require('lodash');
const { Web3Adapter } = require('contract-proxy-kit');

module.exports = define(
  'gnosisService',
  ({
    logger,
    config,
    transactionGasEstimationService,
    gnosisAssets,
    web3,
    evmOperationEncodingService,
    constants: {
      ZERO_ADDRESS,
      COINSHIFT_ADDRESS,
      TRANSACTION_PROHIBIT,
      TRANSACTION: { USER_ACTION_STATUS },
    },
    CustomError,
    container,
    signingService,
    utils,
  }) => {
    const { APPROVE, REJECT, APPROVE_EXECUTE, REJECT_EXECUTE } = USER_ACTION_STATUS;
    const SIMPLE_SIGN = 'simpleSign';
    const EIP_721_SIGN = 'eip712Sign';
    const SIGN = 'sign';

    const getOwnersAbi = [
      {
        constant: true,
        inputs: [],
        name: 'getOwners',
        outputs: [{ internalType: 'address[]', name: '', type: 'address[]' }],
        payable: false,
        stateMutability: 'view',
        type: 'function',
      },
      {
        constant: true,
        inputs: [],
        name: 'getThreshold',
        outputs: [{ internalType: 'uint256', name: '', type: 'uint256' }],
        payable: false,
        stateMutability: 'view',
        type: 'function',
      },
    ];

    const gnosisSafeVersionAbi = [
      {
        constant: true,
        inputs: [],
        name: 'VERSION',
        outputs: [{ name: '', type: 'string' }],
        payable: false,
        stateMutability: 'view',
        type: 'function',
      },
    ];

    const getBlockOfNonce = async ({ gnosisContract, nonce, minBlock, maxBlock }) => {
      let result = -1;
      while (minBlock <= maxBlock) {
        const mid = Math.floor((minBlock + maxBlock) / 2);
        const nonceAtBlock = (await gnosisContract.methods.nonce().call({}, mid)) - 1;

        if (nonceAtBlock === nonce) {
          result = mid;
          maxBlock = mid - 1;
        } else if (nonce < nonceAtBlock) {
          maxBlock = mid - 1;
        } else {
          minBlock = mid + 1;
        }
      }

      return {
        success: result !== -1,
        blockNumber: result,
      };
    };

    const getTransactionsAtNonceRange = async ({ web3RpcInstance, gnosisContract, safeAddress, minNonce, maxNonce }) => {
      const currentBlock = await web3RpcInstance.eth.getBlockNumber();
      // TODO: change minblock based on cron job frequency and block creation rate to be most accurate
      const minBlock = currentBlock - 450;
      const maxBlock = currentBlock;
      const transactionsWithDuplicates = [];

      for (let nonce = minNonce; nonce <= maxNonce; nonce++) {
        const block = await getBlockOfNonce({ gnosisContract, nonce, minBlock, maxBlock });
        logger.info(`block response :: ${JSON.stringify(block)}`);
        if (!block.success) {
          transactionsWithDuplicates.push({
            nonce,
            transactions: [],
          });
          continue;
        }

        const { transactions: blockTransactions, timestamp } = await web3RpcInstance.eth.getBlock(block.blockNumber, true);
        transactionsWithDuplicates.push({
          nonce,
          transactions: blockTransactions
            .filter(({ to }) => to?.toLowerCase() === safeAddress.toLowerCase())
            .map((t) => {
              t.nonce = nonce;
              t.timestamp = timestamp;
              return t;
            }),
        });
      }
      return Object.fromEntries(
        Object.entries(_.groupBy(transactionsWithDuplicates, (e) => e.nonce)).map(([nonce, objects]) => [
          nonce,
          _.uniqBy(
            objects.map(({ transactions }) => transactions),
            'hash'
          ),
        ])
      );
    };

    const getSafeOwners = async ({ requests }) => {
      try {
        requests = Array.isArray(requests) ? requests : [requests];
        const networkWeb3Mapping = {};
        const networkMultiCallMapping = {};
        const networkMultiCallRequestMapping = {};

        requests.forEach(({ safeAddress, networkId }) => {
          const numberNetworkId = parseInt(networkId, 10);
          let rpcWeb3Instance;
          if (Object.prototype.hasOwnProperty.call(networkWeb3Mapping, numberNetworkId)) {
            rpcWeb3Instance = networkWeb3Mapping[numberNetworkId];
          } else {
            rpcWeb3Instance = web3.getRpcWeb3Instance(config.networks[numberNetworkId].networkRpcUrl);
            networkWeb3Mapping[numberNetworkId] = rpcWeb3Instance;
            const multiCallContractAddress = config.networks[numberNetworkId].multiCallContract;
            networkMultiCallMapping[numberNetworkId] = new MultiCall(rpcWeb3Instance, multiCallContractAddress);
          }
          const gnosisContract = new rpcWeb3Instance.eth.Contract(getOwnersAbi, safeAddress);
          const request = {
            safeAddress,
            networkId: `${numberNetworkId}`,
            owners: gnosisContract.methods.getOwners(),
            threshold: gnosisContract.methods.getThreshold(),
          };

          if (Object.prototype.hasOwnProperty.call(networkMultiCallRequestMapping, numberNetworkId)) {
            networkMultiCallRequestMapping[numberNetworkId].push(request);
          } else {
            networkMultiCallRequestMapping[numberNetworkId] = [request];
          }
        });

        const multiCallPromises = [];
        const result = {};
        for (const [networkId, multiCall] of Object.entries(networkMultiCallMapping)) {
          multiCallPromises.push(
            retry(
              async () => {
                try {
                  return multiCall.all([networkMultiCallRequestMapping[networkId]]);
                } catch (error) {
                  logger.error(`failed to get safeOwners for networkId: ${networkId}`);
                  throw error;
                }
              },
              {
                retries: 3,
              }
            )
          );
        }
        const multiCallResponse = await Promise.all(multiCallPromises);
        multiCallResponse.flat(2).forEach(({ safeAddress, networkId, owners, threshold }) => {
          if (Object.prototype.hasOwnProperty.call(result, safeAddress)) {
            if (!Object.prototype.hasOwnProperty.call(result[safeAddress], networkId)) {
              result[safeAddress][networkId] = {};
            }
            result[safeAddress][networkId] = { owners: owners ?? [], threshold: parseInt(threshold ?? 0, 10) };
          } else {
            result[safeAddress] = {
              [networkId]: { owners: owners ?? [], threshold: parseInt(threshold ?? 0, 10) },
            };
          }
        });
        return result;
      } catch (error) {
        logger.error(`Error while getting safe owners for request ${JSON.stringify(requests)}`, error);
        throw error;
      }
    };

    const createSafeCallData = async ({ threshold: stringThreshold = '1', networkId: stringNetworkId, ownerAddresses }) => {
      const networkId = parseInt(stringNetworkId, 10);
      const threshold = parseInt(stringThreshold, 10);

      const web3Instance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);

      // l2 -> polygon, arbitrum, optimism: scope
      let gnosisSafeMasterContract;
      let gnosisSafeContractAddress;
      if ([137, 42161, 10, 56, 43114].includes(networkId)) {
        gnosisSafeContractAddress = gnosisAssets.latest.gnosisSafeL2.networkAddresses[stringNetworkId];
        const gnosisSafeL2Abi = gnosisAssets.latest.gnosisSafeL2.abi;
        gnosisSafeMasterContract = new web3Instance.eth.Contract(gnosisSafeL2Abi, gnosisSafeContractAddress);
      } else {
        gnosisSafeContractAddress = gnosisAssets.latest.gnosisSafe.networkAddresses[stringNetworkId];
        const gnosisSafeL1Abi = gnosisAssets.latest.gnosisSafe.abi;
        gnosisSafeMasterContract = new web3Instance.eth.Contract(gnosisSafeL1Abi, gnosisSafeContractAddress);
      }

      const proxyFactoryContractAddress = gnosisAssets.latest.proxyFactory.networkAddresses[stringNetworkId];
      const proxyFactoryAbi = gnosisAssets.latest.proxyFactory.abi;
      const proxyFactoryContract = new web3Instance.eth.Contract(proxyFactoryAbi, proxyFactoryContractAddress);

      const creationData = gnosisSafeMasterContract.methods
        .setup(ownerAddresses, threshold, ZERO_ADDRESS, ZERO_ADDRESS, ZERO_ADDRESS, ZERO_ADDRESS, 0, ZERO_ADDRESS)
        .encodeABI();

      let gasLimit = (await proxyFactoryContract.methods.createProxy(gnosisSafeContractAddress, creationData).estimateGas()) * 10;
      if (networkId === 42161) {
        gasLimit = gasLimit > 2_000_000 ? 2_000_000 : gasLimit;
      } else {
        gasLimit = gasLimit > 1_500_000 ? 1_500_000 : gasLimit;
      }

      const calldata = proxyFactoryContract.methods.createProxy(gnosisSafeContractAddress, creationData).encodeABI();

      return {
        metadata: { input: { to: proxyFactoryContractAddress, networkId, data: calldata } },
        defaultSigningStrategy: { defaultAction: { type: SIGN, networkId, calldata, gasLimit, to: proxyFactoryContractAddress } },
      };
    };

    const getSafeContract = async ({ safeAddress, networkId }) => {
      const web3Instance = web3.getRpcWeb3Instance(config.networks[parseInt(networkId, 10)].networkRpcUrl);
      const gnosisSafeVersionContract = new web3Instance.eth.Contract(gnosisSafeVersionAbi, safeAddress);
      const safeVersion = await utils.rpcCall(gnosisSafeVersionContract.methods.VERSION().call(), 5);

      const isSafeVersionAbove130 = semver.satisfies(safeVersion, '>=1.3.0');

      const gnosisAbi = isSafeVersionAbove130 ? gnosisAssets['v1.3.0'].gnosisSafe.abi : gnosisAssets['v1.2.0'].gnosisSafe.abi;
      return new web3Instance.eth.Contract(gnosisAbi, safeAddress);
    };

    const getTransactionNonce = async ({ safeAddress, networkId }) => {
      const proxyContract = await getSafeContract({ safeAddress, networkId });
      let nonce = await utils.rpcCall(proxyContract.methods.nonce().call(), 5);
      nonce = parseInt(nonce, 10);
      logger.info(`Blockchain contract nonce for ${safeAddress} is ${nonce}`);
      return nonce;
    };

    const encodeTransactionActionsSignatureData = async ({ operations, networkId, safeAddress, accountId, organisationId, transactionType }) => {
      const { transactionUtilService } = container.cradle;
      const {
        to,
        value,
        data: approveDataHash,
        operation,
      } = await evmOperationEncodingService.encode({ operations, networkId, safeAddress, transactionType });
      const rejectDataHash = '0x';

      const gasPrice = 0;
      const gasToken = ZERO_ADDRESS;
      const approveRefundReceiver = COINSHIFT_ADDRESS;
      const rejectRefundReceiver = ZERO_ADDRESS;

      const proxyContract = await getSafeContract({ safeAddress, networkId });
      const nonce = await transactionUtilService.getTransactionNonce({
        account: { id: accountId, accountAddress: safeAddress },
        networkId,
        organisationId,
      });
      logger.info(`nonce for ${safeAddress} is ${nonce}`);
      const safeTxGas = 0;

      const baseGas = 0;
      const approveTransactionHash = await utils.rpcCall(
        proxyContract.methods
          .getTransactionHash(to, value, approveDataHash, operation, safeTxGas, baseGas, gasPrice, gasToken, approveRefundReceiver, nonce)
          .call(),
        5
      );

      const rejectTransactionHash = await utils.rpcCall(
        proxyContract.methods
          .getTransactionHash(safeAddress, value, rejectDataHash, 0, safeTxGas, baseGas, gasPrice, gasToken, rejectRefundReceiver, nonce)
          .call(),
        5
      );

      const metadata = { to, value, operation, gasPrice, baseGas, gasToken, refundReceiver: approveRefundReceiver, safeTxGas, nonce };
      const eip712ApprovedTransactionHash = await signingService.eip712Signer({
        accountAddress: safeAddress,
        networkId,
        gnosisSafeVersionAbi,
        metadata: { ...metadata, refundReceiver: approveRefundReceiver, data: approveDataHash },
      });
      metadata.operation = 0;
      metadata.to = safeAddress;
      const eip712RejectedTransactionHash = await signingService.eip712Signer({
        accountAddress: safeAddress,
        networkId,
        gnosisSafeVersionAbi,
        metadata: { ...metadata, refundReceiver: rejectRefundReceiver, data: rejectDataHash, value: 0 },
      });

      return {
        metadata: {
          input: {
            [APPROVE]: {
              to,
              value,
              data: approveDataHash,
              operation,
              safeTxGas,
              baseGas,
              gasPrice,
              gasToken,
              refundReceiver: approveRefundReceiver,
              nonce,
              contractTransactionHash: approveTransactionHash,
            },
            [REJECT]: {
              to: safeAddress,
              value: 0,
              data: rejectDataHash,
              operation: 0,
              safeTxGas,
              baseGas,
              gasPrice,
              gasToken,
              refundReceiver: rejectRefundReceiver,
              nonce,
              contractTransactionHash: rejectTransactionHash,
            },
          },
        },
        signingData: {
          defaultSigningStrategy: {
            [APPROVE]: { type: SIMPLE_SIGN, data: approveTransactionHash },
            [REJECT]: { type: SIMPLE_SIGN, data: rejectTransactionHash },
          },
          eip712SigningStrategy: {
            [APPROVE]: { type: EIP_721_SIGN, data: eip712ApprovedTransactionHash },
            [REJECT]: { type: EIP_721_SIGN, data: eip712RejectedTransactionHash },
          },
        },
      };
    };

    const encodeExecTransactionCallData = async ({ operations, networkId, safeAddress, transaction, transactionUserActions = [], owner }) => {
      const safeOwnersResult = await getSafeOwners({ requests: { safeAddress, networkId } });
      const { owners } = safeOwnersResult[safeAddress][networkId];
      if (!owners.some((e) => e === owner)) {
        throw new CustomError(TRANSACTION_PROHIBIT.code, TRANSACTION_PROHIBIT.status, 'The requested user cannot execute the trasaction');
      }

      const {
        to,
        value,
        data,
        operation,
        safeTxGas,
        baseGas,
        gasPrice,
        gasToken,
        refundReceiver: approveRefundReceiver,
      } = transaction.metadata.input.APPROVE;
      const {
        to: rejectTo,
        operation: rejectOperation,
        data: rejectionDataHash,
        refundReceiver: rejectRefundReceiver,
      } = transaction.metadata.input.REJECT;

      if (!transactionUserActions.some((e) => e.signingAddress.toLowerCase() === owner.toLowerCase())) {
        // TODO: add auto approve signature if it doesn't exist
        const ethLibAdapter = new Web3Adapter({ web3: web3.web3 });

        const autoApprovedSignature = ethLibAdapter.abiEncodePacked(
          { type: 'uint256', value: owner }, // r
          { type: 'uint256', value: 0 }, // s
          { type: 'uint8', value: 1 } // v
        );

        transactionUserActions.push({ signingAddress: owner, signature: autoApprovedSignature });
      }

      const signatureBytes = `0x${transactionUserActions
        .sort((a, b) => (a.signingAddress.toLowerCase() > b.signingAddress.toLowerCase() ? 1 : -1))
        .map(({ signature }) => signature.replace('0x', ''))
        .join('')}`;

      const proxyContract = await getSafeContract({ safeAddress, networkId });

      const approveCalldata = proxyContract.methods
        .execTransaction(to, `${value}`, data, operation, safeTxGas, baseGas, gasPrice, gasToken, approveRefundReceiver, signatureBytes)
        .encodeABI();
      const rejectCalldata = proxyContract.methods
        .execTransaction(
          rejectTo,
          0,
          rejectionDataHash,
          rejectOperation,
          safeTxGas,
          baseGas,
          gasPrice,
          gasToken,
          rejectRefundReceiver,
          signatureBytes
        )
        .encodeABI();

      const [approveGasLimit, rejectGasLimit] = await Promise.all([
        transactionGasEstimationService.getEstimatedGas({
          operations,
          networkId,
          safeAddress,
          from: owner,
          to: safeAddress,
          data: approveCalldata,
        }),
        transactionGasEstimationService.getEstimatedGas({
          operations: [],
          networkId,
          safeAddress,
          from: owner,
          to: safeAddress,
          data: rejectCalldata,
        }),
      ]);

      return {
        signingData: {
          defaultSigningStrategy: {
            [APPROVE_EXECUTE]: { type: SIGN, networkId, calldata: approveCalldata, gasLimit: approveGasLimit, to: safeAddress },
            [REJECT_EXECUTE]: { type: SIGN, networkId, calldata: rejectCalldata, gasLimit: rejectGasLimit, to: safeAddress },
          },
          eip712SigningStrategy: {
            [APPROVE_EXECUTE]: { type: SIGN, networkId, calldata: approveCalldata, gasLimit: approveGasLimit, to: safeAddress },
            [REJECT_EXECUTE]: { type: SIGN, networkId, calldata: rejectCalldata, gasLimit: rejectGasLimit, to: safeAddress },
          },
        },
      };
    };

    const validateSafeAddress = async (reqBody) => {
      const result = [];
      const { safeAddressesToValidate } = reqBody;
      if (safeAddressesToValidate && Array.isArray(safeAddressesToValidate)) {
        for (const safeAddressObj of safeAddressesToValidate) {
          const { safeAddress, networkId } = safeAddressObj;
          if (safeAddress && networkId) {
            try {
              const ownerResult = await getSafeOwners({ requests: { safeAddress: safeAddressObj.safeAddress, networkId: safeAddressObj.networkId } });
              if (ownerResult && ownerResult[safeAddress] && ownerResult[safeAddress][networkId] && ownerResult[safeAddress][networkId].owners) {
                const { owners } = ownerResult[safeAddress][networkId];
                if (owners && owners.length) {
                  result.push({ safeAddress, networkId, isValid: true });
                  continue;
                }
                result.push({ safeAddress, networkId, isValid: false });
              } else {
                result.push({ safeAddress, networkId, isValid: false });
              }
            } catch (err) {
              logger.error(`Something went wrong while fetching owners for safeAddress: ${safeAddress} and networkId: ${networkId} `, err);
              result.push({ safeAddress, networkId, isValid: false });
            }
          } else {
            logger.error(`safeAddress: ${safeAddress} or networkId: ${networkId} any one of the required parameter is misssing`);
          }
        }
        return result;
      }
      logger.error(`safeAddresses to validate is not a valid aaray`);
      throw new Error('safeAddresses to validate is not a valid aaray');
    };

    const getSafeDetails = async (requests) => {
      const result = [];
      if (requests && Array.isArray(requests) && requests.length) {
        for (const safeAddressObj of requests) {
          const { safeAddress, networkId } = safeAddressObj;
          if (safeAddress && networkId) {
            try {
              const ownerResult = await getSafeOwners({ requests: { safeAddress: safeAddressObj.safeAddress, networkId: safeAddressObj.networkId } });
              if (ownerResult && ownerResult[safeAddress] && ownerResult[safeAddress][networkId]) {
                const { owners, threshold } = ownerResult[safeAddress][networkId];
                result.push({ safeAddress, networkId, owners, threshold });
              } else {
                result.push({ safeAddress, networkId, owners: [], threshold: 0 });
              }
            } catch (err) {
              logger.error(`Something went wrong while fetching owners for safeAddress: ${safeAddress} and networkId: ${networkId} `, err);
              result.push({ safeAddress, networkId, owners: [], threshold: 0 });
            }
          } else {
            logger.error(`safeAddress: ${safeAddress} or networkId: ${networkId} any one of the required parameter is misssing`);
          }
        }
        return result;
      }
      logger.error(`requests to get safe details is not a valid array or length is 0`);
      throw new Error('requests to safe details is not a valid array or length is 0');
    };

    const doSafeExistInNetwork = async (safeAddress, networkId) => {
      const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
      const gnosisSafeL2Abi = gnosisAssets.latest.gnosisSafe.abi;
      const gnosisSafeVersionContract = new web3RpcInstance.eth.Contract(gnosisSafeL2Abi, safeAddress);
      try {
        const exist = await utils.rpcCall(gnosisSafeVersionContract.methods.getChainId().call(), 5);
        return !!exist;
      } catch (error) {
        logger.error(`Error while getting network for safe :: ${safeAddress}`);
        return false;
      }
    };

    const isSigner = async (safeAddress, networkId, signerAddress) => {
      const web3RpcInstance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
      const gnosisSafeL2Abi = gnosisAssets.latest.gnosisSafe.abi;
      const gnosisSafeVersionContract = new web3RpcInstance.eth.Contract(gnosisSafeL2Abi, safeAddress);
      try {
        const owners = await utils.rpcCall(gnosisSafeVersionContract.methods.getOwners().call(), 5);
        return owners.includes(signerAddress);
      } catch (error) {
        logger.error(`Error while validating signer for safeAddress :: ${safeAddress}, networkId :: ${networkId}, signerAddress :: ${signerAddress}`);
        throw error;
      }
    };

    const getSafeThresholds = async ({ requests }) => {
      try {
        requests = Array.isArray(requests) ? requests : [requests];
        const networkWeb3Mapping = {};
        const networkMultiCallMapping = {};
        const networkMultiCallRequestMapping = {};

        requests.forEach(({ safeAddress, networkId }) => {
          const numberNetworkId = parseInt(networkId, 10);
          let rpcWeb3Instance;
          if (Object.prototype.hasOwnProperty.call(networkWeb3Mapping, numberNetworkId)) {
            rpcWeb3Instance = networkWeb3Mapping[numberNetworkId];
          } else {
            rpcWeb3Instance = web3.getRpcWeb3Instance(config.networks[numberNetworkId].networkRpcUrl);
            networkWeb3Mapping[numberNetworkId] = rpcWeb3Instance;
            const multiCallContractAddress = config.networks[numberNetworkId].multiCallContract;
            networkMultiCallMapping[numberNetworkId] = new MultiCall(rpcWeb3Instance, multiCallContractAddress);
          }
          const gnosisContract = new rpcWeb3Instance.eth.Contract(getOwnersAbi, safeAddress);
          const request = {
            safeAddress,
            networkId: `${numberNetworkId}`,
            threshold: gnosisContract.methods.getThreshold(),
          };

          if (Object.prototype.hasOwnProperty.call(networkMultiCallRequestMapping, numberNetworkId)) {
            networkMultiCallRequestMapping[numberNetworkId].push(request);
          } else {
            networkMultiCallRequestMapping[numberNetworkId] = [request];
          }
        });

        const multiCallPromises = [];
        const result = {};
        for (const [networkId, multiCall] of Object.entries(networkMultiCallMapping)) {
          multiCallPromises.push(
            retry(
              async () => {
                try {
                  return multiCall.all([networkMultiCallRequestMapping[networkId]]);
                } catch (error) {
                  logger.error(`failed to get safeOwners for networkId: ${networkId}`);
                  throw error;
                }
              },
              {
                retries: 3,
              }
            )
          );
        }
        const multiCallResponse = await Promise.all(multiCallPromises);
        multiCallResponse.flat(2).forEach(({ safeAddress, networkId, threshold }) => {
          if (Object.prototype.hasOwnProperty.call(result, safeAddress)) {
            if (!Object.prototype.hasOwnProperty.call(result[safeAddress], networkId)) {
              result[safeAddress][networkId] = {};
            }
            result[safeAddress][networkId] = parseInt(threshold ?? 0, 10);
          } else {
            result[safeAddress] = {
              [networkId]: parseInt(threshold ?? 0, 10),
            };
          }
        });
        return result;
      } catch (error) {
        logger.error(`Error while getting safe owners for request ${JSON.stringify(requests)}`, error);
        throw error;
      }
    };

    return {
      createSafeCallData,
      getSafeOwners,
      encodeTransactionActionsSignatureData,
      encodeExecTransactionCallData,
      getTransactionNonce,
      validateSafeAddress,
      getSafeDetails,
      doSafeExistInNetwork,
      isSigner,
      getSafeThresholds,
      getBlockOfNonce,
      getTransactionsAtNonceRange,
    };
  }
);
