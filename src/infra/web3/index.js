// eslint-disable-next-line import/no-self-import
const Web3 = require('web3');
const eip712 = require('eip-712');
const util = require('ethereumjs-util');
const { define } = require('../../containerHelper');
const chunk = require('lodash/chunk');

module.exports = define('web3', ({ config }) => {
  const web3 = new Web3();

  const getRpcWeb3Instance = (url) => new Web3(new Web3.providers.HttpProvider(url));

  const getWsWeb3Instance = (url) => new Web3(new Web3.providers.WebsocketProvider(url));

  const getWsWeb3InstanceWithProvidedOptions = (url) =>
    new Web3(
      new Web3.providers.WebsocketProvider(url, {
        timeout: 30000, // ms

        clientConfig: {
          // Useful if requests are large
          maxReceivedFrameSize: 100000000, // bytes - default: 1MiB
          maxReceivedMessageSize: 100000000, // bytes - default: 8MiB

          // Useful to keep a connection alive
          keepalive: true,
          keepaliveInterval: -1, // ms
        },

        // Enable auto reconnection
        reconnect: {
          auto: true,
          delay: 1000, // ms
          maxAttempts: 10,
          onTimeout: false,
        },
      })
    );

  const sign = (message, privateKey) => web3.eth.accounts.sign(message, privateKey);

  const verify = (message, signature) => web3.eth.accounts.recover(message, signature);

  const ensResolver = (ens) => web3.eth.ens.getAddress(ens);

  const toCheckSum = (address) => {
    try {
      return web3.utils.toChecksumAddress(address);
    } catch (error) {
      return false;
    }
  };

  const checkCheckSum = (address) => {
    try {
      return web3.utils.checkAddressChecksum(address);
    } catch (error) {
      return false;
    }
  };

  const eipSign = (data, privateKey) => {
    data = eip712.getMessage(JSON.parse(data), true);
    const signedMessage = util.ecsign(data, Buffer.from(privateKey, 'hex'));
    const signedHash = util.toRpcSig(signedMessage.v, signedMessage.r, signedMessage.s).toString('hex');
    return signedHash;
  };

  const eipVerify = (signature, signingData) => {
    signingData = eip712.getMessage(JSON.parse(signingData), true);
    const sigDecoded = util.fromRpcSig(signature);
    const recoveredPub = util.ecrecover(Buffer.from(signingData, 'hex'), sigDecoded.v, sigDecoded.r, sigDecoded.s);
    const recoveredAddress = toCheckSum(`0x${util.pubToAddress(recoveredPub).toString('hex')}`);
    return recoveredAddress;
  };

  const findImplAddressOfProxyBySlot = async (proxyAddress, slotLocation, networkId) => {
    const provider = getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
    let implAddress = await provider.utils.toHex(await provider.eth.getStorageAt(proxyAddress, slotLocation));
    implAddress = `0x${implAddress.slice(26)}`;
    const addressType = await provider.eth.getCode(implAddress);
    return addressType !== '0x' ? implAddress : null;
  };

  const findImplAddressOfProxyContract = async (proxyAddress, networkId) => {
    let implAddress = await findImplAddressOfProxyBySlot(
      proxyAddress,
      '0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc',
      networkId
    );
    if (implAddress == null) {
      implAddress = await findImplAddressOfProxyBySlot(proxyAddress, '0', networkId);
    }

    return implAddress;
  };

  const getContractName = async (contractAddress, networkId) => {
    const abi = [
      {
        constant: true,
        inputs: [],
        name: 'NAME',
        outputs: [{ internalType: 'string', name: '', type: 'string' }],
        payable: false,
        stateMutability: 'view',
        type: 'function',
      },
    ];

    const provider = getWsWeb3Instance(config.networks[networkId].wsUrl);

    const contractObj = new provider.eth.Contract(abi, contractAddress);
    return contractObj.methods.NAME().call();
  };
  const fetchTransactionReceipts = (transactions) => {
    return new Promise(async (resolve) => {
      const networkIdWeb3Mapping = {};

      const web3BatchRequests = {};

      const transactionReceipts = [];

      transactions.forEach(({ networkId, transactionHash }) => {
        if (!web3BatchRequests[networkId]) {
          web3BatchRequests[networkId] = [];
        }

        if (!networkIdWeb3Mapping[networkId]) {
          networkIdWeb3Mapping[networkId] = new Web3(new Web3.providers.HttpProvider(config.networks[networkId].networkRpcUrl));
        }

        const web3RpcInstance = networkIdWeb3Mapping[networkId];

        web3BatchRequests[networkId].push(
          web3RpcInstance.eth.getTransactionReceipt.request(transactionHash, (err, receipt) => {
            if (err) {
              console.log(`Failed to get receipt for ${transactionHash} on network ${networkId}`);
              transactionReceipts.push({ networkId, transactionHash, success: false });
            } else {
              transactionReceipts.push({ networkId, transactionHash, success: true, receipt });
            }
          })
        );
      });

      for (const [networkId, batchRequests] of Object.entries(web3BatchRequests)) {
        // chunk batchRequests in batches of 500 using lodash to prevent callback overload
        const batchRequestsChunks = chunk(batchRequests, 500);
        for (const batchRequestsChunk of batchRequestsChunks) {
          const batch = new networkIdWeb3Mapping[networkId].BatchRequest();
          batchRequestsChunk.forEach((batchRequest) => {
            batch.add(batchRequest);
          });
          batch.execute();

          // sleep 1 second
          await new Promise((resolve) => setTimeout(resolve, 1000));
        }
      }

      while (true) {
        console.log(`fetched ${transactionReceipts.length} out of ${transactions.length} transactions receipts`);
        if (transactionReceipts.length === transactions.length) {
          break;
        }
        // sleep 1 second
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }

      resolve(transactionReceipts);
    });
  };

  const fetchTransactions = (transactions) => {
    return new Promise(async (resolve) => {
      const networkIdWeb3Mapping = {};

      const web3BatchRequests = {};

      const result = [];

      transactions.forEach(({ networkId, transactionHash }) => {
        if (!web3BatchRequests[networkId]) {
          web3BatchRequests[networkId] = [];
        }

        if (!networkIdWeb3Mapping[networkId]) {
          networkIdWeb3Mapping[networkId] = new Web3(new Web3.providers.HttpProvider(config.networks[networkId].networkRpcUrl));
        }

        const web3RpcInstance = networkIdWeb3Mapping[networkId];

        web3BatchRequests[networkId].push(
          web3RpcInstance.eth.getTransaction.request(transactionHash, (err, transaction) => {
            if (err) {
              console.log(`Failed to get transaction for ${transactionHash} on network ${networkId}`);
              result.push({ networkId, transactionHash, success: false });
            } else {
              result.push({ networkId, transactionHash, success: true, transaction });
            }
          })
        );
      });

      for (const [networkId, batchRequests] of Object.entries(web3BatchRequests)) {
        // chunk batchRequests in batches of 500 using lodash to prevent callback overload
        const batchRequestsChunks = chunk(batchRequests, 500);
        for (const batchRequestsChunk of batchRequestsChunks) {
          const batch = new networkIdWeb3Mapping[networkId].BatchRequest();
          batchRequestsChunk.forEach((batchRequest) => {
            batch.add(batchRequest);
          });
          batch.execute();

          // sleep 1 second
          await new Promise((resolve) => setTimeout(resolve, 1000));
        }
      }

      while (true) {
        console.log(`fetched ${result.length} out of ${transactions.length} transactions`);
        if (result.length === transactions.length) {
          break;
        }
        // sleep 1 second
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }

      resolve(result);
    });
  };

  const fetchBlocks = async (blockNumbers, networkId) => {
    return new Promise(async (resolve, _) => {
      const networkIdWeb3Mapping = {};

      const web3BatchRequests = {};

      const blocks = [];

      blockNumbers.forEach((blockNumber) => {
        if (!web3BatchRequests.hasOwnProperty(networkId)) {
          web3BatchRequests[networkId] = [];
        }

        if (!networkIdWeb3Mapping.hasOwnProperty(networkId)) {
          networkIdWeb3Mapping[networkId] = new Web3(new Web3.providers.HttpProvider(config.networks[networkId].networkRpcUrl));
        }

        const web3RpcInstance = networkIdWeb3Mapping[networkId];

        web3BatchRequests[networkId].push(
          web3RpcInstance.eth.getBlock.request(blockNumber, (err, block) => {
            if (err) {
              console.log(`Failed to get block for ${blockNumber} on network ${networkId}`);
              blocks.push({ blockNumber, success: false });
            } else {
              blocks.push({ blockNumber, success: true, block });
            }
          })
        );
      });

      for (const [networkId, batchRequests] of Object.entries(web3BatchRequests)) {
        // chunk batchRequests in batches of 500 using lodash to prevent callback overload
        const batchRequestsChunks = chunk(batchRequests, 500);
        for (const batchRequestsChunk of batchRequestsChunks) {
          const batch = new networkIdWeb3Mapping[networkId].BatchRequest();
          batchRequestsChunk.forEach((batchRequest) => {
            batch.add(batchRequest);
          });
          batch.execute();

          // sleep 1 second
          await new Promise((resolve) => setTimeout(resolve, 1000));
        }
      }

      while (true) {
        console.log(`fetched ${blocks.length} out of ${blockNumbers.length} blocks`);
        if (blocks.length === blockNumbers.length) {
          break;
        }
        // sleep 1 second
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }

      resolve(blocks);
    });
  };

  return {
    web3,
    sign,
    verify,
    getRpcWeb3Instance,
    getWsWeb3Instance,
    toCheckSum,
    checkCheckSum,
    ensResolver,
    eipSign,
    eipVerify,
    getWsWeb3InstanceWithProvidedOptions,
    findImplAddressOfProxyContract,
    getContractName,
    fetchTransactionReceipts,
    fetchTransactions,
    fetchBlocks,
  };
});
