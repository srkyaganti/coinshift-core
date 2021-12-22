import { services } from '../factory'

describe("Verification Step", () => {
  it("Create Random String and validate", async () => {
    const userVerificationService = services('userVerificationService')
    let privateKey = 'e921cfa688557c1efc23bfbbffad98cda3a5c80588b582575a8b57f0c543f926'
    let publicKey = '0x3F4b530459CCeFDb26E37e8fc6338e1DCbdDc447'
    // Generate signing key
    const uuid = userVerificationService.generateRandomStringForVerification()
    // Generate new signing key from FE using wallet address


    // Verify new signing key with wallet address 
    console.log(verify)

  });
});
