const { define } = require('src/containerHelper');

module.exports = define(
  'streaming',
  ({
    web3: { web3 },
    web3: web3Instance,
    logger,
    CustomError,
    config,
    abis: {
      evm: {
        erc20,
        strollerManager: strollerManagerAbi,
        superfluidHost: hostABI,
        constantFlowAgreement: cfaABI,
        superToken: superTokenAbi,
        erc20: erc20Abi,
      },
    },
    constants: { STREAM_PAYOUT, RUNTIME_ERROR, STREAMING, networkNativeToken, networkTypes },
    bigNumber,
    superTokenService,
    gelatoService,
  }) => {
    const _getSuperTokenBalance = async ({ networkId, tokenAddress, safeAddress, flowRate, symbol, decimal }) => {
      const web3RpcInstance = web3Instance.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
      const ecr20Contract = new web3RpcInstance.eth.Contract(erc20, tokenAddress);
      const balance = await ecr20Contract.methods.balanceOf(safeAddress).call();
      const transferAmount = flowRate * STREAM_PAYOUT.TOPUP.DURATION;
      const balanceInEtherUnit = bigNumber.multiply(balance, 10 ** (18 - decimal));
      if (bigNumber.isGreaterThan(transferAmount, balanceInEtherUnit)) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `Transfer amount should not be greater than ${symbol} balance`);
      }
      return bigNumber.wrap(transferAmount);
    };

    const _formOperations = {
      DELETE: ({
        superfluidAddress: { hostAddress, cfaAddress },
        superFluidContracts: { host, cfa },
        stream: { superTokenAddress, RECEIVER_ADDRESS },
        safeAddress,
      }) => {
        const cfaTx = cfa.methods.deleteFlow(superTokenAddress, safeAddress, RECEIVER_ADDRESS, '0x').encodeABI();
        return [{ operation: 0, value: 0, to: hostAddress, data: host.methods.callAgreement(cfaAddress, cfaTx, '0x').encodeABI() }];
      },
      UPDATE: async ({
        superfluidAddress: { hostAddress, cfaAddress },
        superFluidContracts: { host, cfa },
        token: { tokenAddress, decimal, symbol },
        stream: { superTokenAddress, transferAmount, RECEIVER_ADDRESS, flowRate },
        safeAddress,
        networkId,
        tokenMap,
      }) => {
        const cfaTx = cfa.methods.updateFlow(superTokenAddress, RECEIVER_ADDRESS, `${flowRate}`, '0x').encodeABI();
        const erc20Contract = new web3.eth.Contract(erc20Abi, tokenAddress);
        const superTokenContract = new web3.eth.Contract(superTokenAbi, superTokenAddress);
        let upgradedTokenAmount = await _getSuperTokenBalance({ decimal, networkId, tokenAddress, safeAddress, flowRate, symbol });
        logger.info(`streaming transferAmount :: ${transferAmount.toString()} and upgradedTokenAmount :: ${upgradedTokenAmount}`);
        const tokenMapValue = tokenMap.get(`${superTokenAddress}-${tokenAddress}`);
        if (tokenMapValue) {
          upgradedTokenAmount = bigNumber.add(tokenMapValue.upgradedTokenAmount, upgradedTokenAmount);
        }
        tokenMap.set(`${superTokenAddress}-${tokenAddress}`, {
          erc20Contract,
          superTokenContract,
          upgradedTokenAmount,
          flowType: 'UPDATE',
        });
        return [{ operation: 0, value: 0, to: hostAddress, transferAmount, data: host.methods.callAgreement(cfaAddress, cfaTx, '0x').encodeABI() }];
      },
      CREATE: async ({
        superfluidAddress: { hostAddress, cfaAddress, erc20RollOutStrategyAddress, strollerSmartContractAddress },
        superFluidContracts: { host, cfa },
        token: { tokenAddress, decimal, symbol },
        stream: { superTokenAddress, transferAmount, RECEIVER_ADDRESS, flowRate },
        safeAddress,
        networkId,
        tokenMap,
      }) => {
        const cfaTx = cfa.methods.createFlow(superTokenAddress, RECEIVER_ADDRESS, `${flowRate}`, '0x').encodeABI();

        const erc20Contract = new web3.eth.Contract(erc20Abi, tokenAddress);
        const superTokenContract = new web3.eth.Contract(superTokenAbi, superTokenAddress);
        const stroller = new web3.eth.Contract(strollerManagerAbi, safeAddress);

        let upgradedTokenAmount = await _getSuperTokenBalance({ decimal, networkId, tokenAddress, safeAddress, flowRate, symbol });
        logger.info(`streaming transferAmount :: ${transferAmount.toString()} and upgradedTokenAmount :: ${upgradedTokenAmount}`);
        const tokenMapValue = tokenMap.get(`${superTokenAddress}-${tokenAddress}`);
        if (tokenMapValue) {
          upgradedTokenAmount = bigNumber.add(tokenMapValue.upgradedTokenAmount, upgradedTokenAmount);
        }
        tokenMap.set(`${superTokenAddress}-${tokenAddress}`, {
          erc20Contract,
          superTokenContract,
          erc20RollOutStrategyAddress,
          upgradedTokenAmount,
          stroller,
          strollerSmartContractAddress,
          flowType: 'CREATE',
        });
        return [{ operation: 0, value: 0, to: hostAddress, data: host.methods.callAgreement(cfaAddress, cfaTx, '0x').encodeABI() }];
      },
    };

    const encode = async ({ operation: operations, networkId, safeAddress }) => {
      operations = Array.isArray(operations) ? operations : [operations];
      const finalOperations = [];
      const tokenMap = new Map();

      for (const operation of operations) {
        logger.info(`Operation are ${JSON.stringify(operation)}`);
        const {
          to,
          amount,
          flowRate,
          flowType,
          token: { address: tokenAddress, decimal, symbol },
        } = operation;
        const transferAmount = bigNumber.multiply(amount, 10 ** decimal);

        const { hostAddress, cfaAddress, erc20RollOutStrategyAddress, strollerSmartContractAddress } = STREAMING?.[networkId] ?? {};
        const superTokenInfo = await superTokenService.getSuperTokenByUnderlyingAddressAndNetworkId({ networkId, tokenAddress });
        if (!superTokenInfo) {
          throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Token not supported by Superfluid');
        }
        const { address: superTokenAddress } = superTokenInfo;
        const RECEIVER_ADDRESS = to;

        // logic to check for existing stream
        const host = new web3.eth.Contract(hostABI, hostAddress);
        const cfa = new web3.eth.Contract(cfaABI, cfaAddress);
        const callAgreementData = await _formOperations[flowType.toUpperCase()]({
          superfluidAddress: { hostAddress, cfaAddress, erc20RollOutStrategyAddress, strollerSmartContractAddress },
          superFluidContracts: { host, cfa },
          token: { tokenAddress, decimal, symbol },
          stream: { superTokenAddress, transferAmount, RECEIVER_ADDRESS, flowRate },
          safeAddress,
          networkId,
          tokenMap,
        });
        finalOperations.push(...callAgreementData);
      }
      for (const [tokenValues, configObj] of tokenMap) {
        const [superTokenAddress, tokenAddress] = tokenValues.split('-');
        const {
          flowType,
          erc20Contract,
          superTokenContract,
          erc20RollOutStrategyAddress,
          strollerSmartContractAddress,
          upgradedTokenAmount,
          stroller,
        } = configObj;
        logger.info(`upgradedTokenAmount for tokenAddress :: ${superTokenAddress} is ${upgradedTokenAmount.toFixed(6)}`);
        // gas fee only for native tokens mapped with wrapped tokens
        const nativeTokenMapping = networkNativeToken[networkTypes.EVM]?.[networkId]?.[tokenAddress];
        const web3RpcInstance = web3Instance.getRpcWeb3Instance(config.networks[networkId].networkRpcUrl);
        const taskId = await gelatoService.getGelatoTaskId({
          web3RpcInstance,
          networkId,
          superTokenAddress,
          underlyingTokenAddress: tokenAddress,
          accountAddress: safeAddress,
        });
        const isTaskRunning = await gelatoService.checkTaskIsRunning({ web3RpcInstance, networkId, taskId });

        finalOperations.unshift(
          { operation: 0, value: 0, to: tokenAddress, data: erc20Contract.methods.approve(superTokenAddress, upgradedTokenAmount).encodeABI() },
          ...(nativeTokenMapping ? [{ operation: 0, value: 2300, to: superTokenAddress, data: '' }] : []),
          { operation: 0, value: 0, to: superTokenAddress, data: superTokenContract.methods.upgrade(upgradedTokenAmount).encodeABI() }
        );
        // deposit function of that super token
        // edit stream append below for external txns
        if (flowType === 'CREATE' && !isTaskRunning) {
          finalOperations.push(
            {
              operation: 0,
              value: 0,
              to: strollerSmartContractAddress,
              data: stroller.methods
                .createTopUp(
                  superTokenAddress,
                  erc20RollOutStrategyAddress,
                  tokenAddress,
                  STREAM_PAYOUT.TOPUP.EXPIRY,
                  STREAM_PAYOUT.TOPUP.LOWER_LIMIT,
                  STREAM_PAYOUT.TOPUP.UPPER_LIMIT
                )
                .encodeABI(),
            },
            {
              operation: 0,
              value: 0,
              to: tokenAddress,
              data: erc20Contract.methods.approve(erc20RollOutStrategyAddress, bigNumber.wrap(STREAM_PAYOUT.TOPUP.AMOUNT)).encodeABI(),
            }
          );
        }
      }
      return finalOperations;
    };

    return { encode };
  }
);
