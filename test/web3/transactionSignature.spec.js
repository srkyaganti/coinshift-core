const { services } = require('../factory');

describe('Transaction Signature', () => {
  it.only('Get safe EIP 712 signature', async () => {
    const signingService = services('signingService');
    const accountAddress = '0xdBEf6c648d95C9A41818F46ea5Cc689F709737Df';
    const networkId = 4;
    const data = await signingService.eip712Signer({ accountAddress, networkId });
    console.log(data);
  });
});
