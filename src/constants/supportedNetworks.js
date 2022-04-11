const EVM = 'evm';

const networkTypes = {
  EVM,
  default: EVM,
};

const networkIds = {
  [networkTypes.EVM]: [1, 4, 137, 56, 43114, 42161, 100, 10],
};

const ZERO_ADDRESS = '0x0000000000000000000000000000000000000000';

const nativeTokens = {
  [networkTypes.EVM]: ZERO_ADDRESS,
};

module.exports = {
  networkTypes,
  networkIds,
  nativeTokens,
  ZERO_ADDRESS,
};
