const EVM = 'evm';

const networkTypes = {
  EVM,
  default: EVM,
};

const networkIds = {
  [networkTypes.EVM]: [1, 5, 10, 56, 100, 137, 1101, 8453, 42161, 42220, 43114],
};

const ZERO_ADDRESS = '0x0000000000000000000000000000000000000000';

const nativeTokens = {
  [networkTypes.EVM]: ZERO_ADDRESS,
};

const evmNetworkIdNativeTokenAddresses = {
  1: ZERO_ADDRESS,
  5: ZERO_ADDRESS,
  10: ZERO_ADDRESS,
  56: ZERO_ADDRESS,
  100: ZERO_ADDRESS,
  137: `0x0000000000000000000000000000000000001010`,
  1101: ZERO_ADDRESS,
  8453: ZERO_ADDRESS,
  42161: ZERO_ADDRESS,
  42220: ZERO_ADDRESS,
  43114: ZERO_ADDRESS,
};

const networkNativeToken = {
  [networkTypes.EVM]: {
    137: {
      '0x0d500B1d8E8eF31E21C99d1Db9A6444d3ADf1270': '0x0000000000000000000000000000000000001010',
    },
    5: {
      ZERO_ADDRESS,
    },
  },
};

module.exports = {
  networkTypes,
  networkIds,
  nativeTokens,
  ZERO_ADDRESS,
  networkNativeToken,
  evmNetworkIdNativeTokenAddresses,
};
