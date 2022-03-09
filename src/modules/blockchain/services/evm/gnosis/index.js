const { define } = require('src/containerHelper');
const { MultiCall } = require('eth-multicall');
const { Web3Adapter } = require('contract-proxy-kit');
const semver = require('semver');

module.exports = define(
  'gnosisService',
  ({ logger, config, gnosisAssets, web3, evmOperationEncodingService, constants: { ZERO_ADDRESS }, gnosisApiService }) => {
    const getOwnersAbi = [
      {
        constant: true,
        inputs: [],
        name: 'getOwners',
        outputs: [
          {
            internalType: 'address[]',
            name: '',
            type: 'address[]',
          },
        ],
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
          };

          if (Object.prototype.hasOwnProperty.call(networkMultiCallRequestMapping, numberNetworkId)) {
            networkMultiCallRequestMapping[numberNetworkId].push(request);
          } else {
            networkMultiCallRequestMapping[numberNetworkId] = [request];
          }
        });

        const multiCallPromises = [];
        for (const [networkId, multiCall] of Object.entries(networkMultiCallMapping)) {
          multiCallPromises.push(multiCall.all([networkMultiCallRequestMapping[networkId]]));
        }
        const multiCallResponse = await Promise.all(multiCallPromises);
        return multiCallResponse.flat(2).map(({ safeAddress, networkId, owners }) => ({ safeAddress, networkId: parseInt(networkId, 10), owners }));
      } catch (error) {
        logger.error(`Error while getting safe owners for request ${JSON.stringify(requests)}`, error);
        throw error;
      }
    };

    const createSafeCallData = async ({ threshold: stringThreshold = '1', networkId: stringNetworkId, ownerAddresses }) => {
      const networkId = parseInt(stringNetworkId, 10);
      const threshold = parseInt(stringThreshold, 10);

      const web3Instance = web3.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);

      const gnosisSafeL2ContractAddress = gnosisAssets.latest.gnosisSafeL2.networkAddresses[stringNetworkId];
      const gnosisSafeL2Abi = gnosisAssets.latest.gnosisSafeL2.abi;
      const gnosisSafeL2MasterContract = new web3Instance.eth.Contract(gnosisSafeL2Abi, gnosisSafeL2ContractAddress);

      const proxyFactoryContractAddress = gnosisAssets.latest.proxyFactory.networkAddresses[stringNetworkId];
      const proxyFactoryAbi = gnosisAssets.latest.proxyFactory.abi;
      const proxyFactoryContract = new web3Instance.eth.Contract(proxyFactoryAbi, proxyFactoryContractAddress);

      const creationData = gnosisSafeL2MasterContract.methods
        .setup(ownerAddresses, threshold, ZERO_ADDRESS, ZERO_ADDRESS, ZERO_ADDRESS, ZERO_ADDRESS, 0, ZERO_ADDRESS)
        .encodeABI();

      const gasLimit = await proxyFactoryContract.methods.createProxy(gnosisSafeL2ContractAddress, creationData).estimateGas();

      const calldata = proxyFactoryContract.methods.createProxy(gnosisSafeL2ContractAddress, creationData).encodeABI();

      return {
        default: {
          networkId,
          calldata,
          gasLimit,
          to: proxyFactoryContractAddress,
        },
      };
    };

    // eslint-disable-next-line consistent-return
    const encodeExecTransactionCallData = async ({ operations, networkId, owner, safeAddress, metaTransactionsEnabled = false }) => {
      const dataHash = await evmOperationEncodingService.encode({ operations, networkId });

      const numberNetworkId = parseInt(networkId, 10);

      const ethLibAdapter = new Web3Adapter({ web3: web3.web3 });

      // Set parameters of execTransaction()
      const to = gnosisAssets.latest.multiSend.networkAddresses[numberNetworkId];
      const valueWei = 0;
      const data = dataHash;
      const operation = 1; // DELEGATECALL
      const gasPrice = 0; // If 0, then no refund to relayer
      const gasToken = ZERO_ADDRESS; // ETH
      const txGasEstimate = 0;
      const baseGasEstimate = 0;
      const executor = ZERO_ADDRESS;
      const refundReceiver = ZERO_ADDRESS;

      const result = await getSafeOwners({ requests: { safeAddress, networkId } });
      const { owners } = result[0];
      if (!owners.includes(owner)) {
        // non owner created the txn
      }

      const isMultiOwner = owners.length > 1;
      const web3Instance = web3.getRpcWeb3Instance(config.networks[numberNetworkId].networkRpcUrl);
      const gnosisSafeVersionContract = new web3Instance.eth.Contract(gnosisSafeVersionAbi, safeAddress);
      const safeVersion = await gnosisSafeVersionContract.methods.VERSION().call();

      const isSafeVersionAbove130 = semver.satisfies(safeVersion, '>=1.3.0');

      const gnosisAbi = isSafeVersionAbove130 ? gnosisAssets['v1.3.0'].gnosisSafe.abi : gnosisAssets['v1.2.0'].gnosisSafe.abi;
      const proxyContract = new web3Instance.eth.Contract(gnosisAbi, safeAddress);
      const { safeTxGas, baseGas, lastUsedNonce } = await gnosisApiService.estimateGas({
        safeAddress,
        to,
        value: valueWei,
        data,
        operation,
        networkId,
      });

      const gasLimit = Number(safeTxGas) + Number(baseGas) + 21000; // giving a little higher gas limit just in case
      const nonce = lastUsedNonce === null ? 0 : lastUsedNonce + 1;

      if (!isMultiOwner) {
        const autoApprovedSignature = ethLibAdapter.abiEncodePacked(
          { type: 'uint256', value: owner }, // r
          { type: 'uint256', value: 0 }, // s
          { type: 'uint8', value: 1 } // v
        );

        if (metaTransactionsEnabled) {
          // let approvedSign;

          const contractTransactionHash = await proxyContract.methods
            .getTransactionHash(to, valueWei, data, operation, 0, baseGasEstimate, gasPrice, gasToken, executor, nonce)
            .call();

          // approvedSign = await getAppropriateSignature({
          //   to,
          //   value: valueWei,
          //   data,
          //   operation,
          //   safeTxGas: 0,
          //   baseGas: baseGasEstimate,
          //   gasPrice,
          //   gasToken,
          //   refundReceiver,
          //   nonce,
          //   contractTransactionHash,
          // });
        } else {
          const calldata = proxyContract.methods
            .execTransaction(to, valueWei, data, operation, txGasEstimate, baseGasEstimate, gasPrice, gasToken, executor, autoApprovedSignature)
            .encodeABI();
          return {
            default: {
              calldata,
              to,
              valueWei,
              safeTxGas,
              baseGas,
              gasPrice,
              gasToken,
              refundReceiver,
            },
          };
        }
      } else {
        // Multiowner
        const multisigNonce = await proxyContract.methods.nonce().call();
        const contractTransactionHash = await proxyContract.methods
          .getTransactionHash(to, valueWei, data, operation, 0, baseGasEstimate, gasPrice, gasToken, executor, multisigNonce)
          .call();

        // TODO: temp, remove this
        console.log(contractTransactionHash);
      }

      // try {
      //   const { safeTxGas, baseGas, lastUsedNonce } = await gnosisApiService.estimateGas(
      //     {
      //       safeAddress: address,
      //       to,
      //       value: valueWei,
      //       data,
      //       operation,
      //       gasToken,
      //     }
      //   );
      //
      //   const gasLimit = Number(safeTxGas) + Number(baseGas) + 21000; // giving a little higher gas limit just in case
      //   const nonce = lastUsedNonce === null ? 0 : lastUsedNonce + 1;
      //
      //   if (!isMultiOwner) {
      //     if (isMetaEnabled) {
      //       let approvedSign;
      //
      //       const contractTransactionHash =
      //         await proxyContract.getTransactionHash(
      //           to,
      //           valueWei,
      //           data,
      //           operation,
      //           0,
      //           baseGasEstimate,
      //           gasPrice,
      //           gasToken,
      //           executor,
      //           nonce
      //         );
      //
      //       approvedSign = await getAppropriateSignature({
      //         to,
      //         value: valueWei,
      //         data,
      //         operation,
      //         safeTxGas: 0,
      //         baseGas: baseGasEstimate,
      //         gasPrice,
      //         gasToken,
      //         refundReceiver,
      //         nonce,
      //         contractTransactionHash,
      //       });
      //
      //       setTxData({
      //         to: safeAddress,
      //         from: safeAddress,
      //         params: [
      //           to,
      //           valueWei,
      //           data,
      //           operation,
      //           txGasEstimate,
      //           baseGasEstimate,
      //           gasPrice,
      //           gasToken,
      //           executor,
      //           approvedSign,
      //         ],
      //         gasLimit,
      //       });
      //     } else {
      //       const tx = await proxyContract.execTransaction(
      //         to,
      //         valueWei,
      //         data,
      //         operation,
      //         txGasEstimate,
      //         baseGasEstimate,
      //         gasPrice,
      //         gasToken,
      //         executor,
      //         autoApprovedSignature,
      //         {
      //           gasLimit,
      //           gasPrice: selectedGasPrice || DEFAULT_GAS_PRICE,
      //         }
      //       );
      //       setTxHash(tx.hash);
      //
      //       await tx.wait();
      //     }
      //   } else {
      //     // Multiowner
      //     let approvedSign;
      //
      //     const contractTransactionHash =
      //       await proxyContract.getTransactionHash(
      //         to,
      //         valueWei,
      //         data,
      //         operation,
      //         0,
      //         baseGasEstimate,
      //         gasPrice,
      //         gasToken,
      //         executor,
      //         multisigNonce
      //       );
      //
      //     approvedSign = await getAppropriateSignature({
      //       to,
      //       value: valueWei,
      //       data,
      //       operation,
      //       safeTxGas: 0,
      //       baseGas: baseGasEstimate,
      //       gasPrice,
      //       gasToken,
      //       refundReceiver,
      //       nonce: multisigNonce,
      //       contractTransactionHash,
      //     });
      //   }
      // } catch (error) {
      //   logger.error('', error);
      // }
    };

    const constructTransactionCallData = async ({ operations = [] }) => {
      if (operations.length === 0) {
        throw new Error('operations cannot be empty');
      }
    };

    return { createSafeCallData, constructTransactionCallData, getSafeOwners, encodeExecTransactionCallData };
  }
);
