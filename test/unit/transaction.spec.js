const { equals } = require('ramda');
const { expect } = require('chai');
const { services, utils, constants } = require('../factory');

describe('Transaction Eligibility', async () => {
  it('single owner', async () => {
    const uuid = utils.getUUID();
    const transactionService = services('transactionService');
    const data = {
      currentConfirmationStep: undefined,
      approvalCount: 0,
      rejectionCount: 0,
      threshold: 1,
      loggedInUserId: uuid,
      confirmationUserId: uuid,
    };
    const result = transactionService.transactionConfirmationEligibility(data);
    expect(equals(result, constants.TRANSACTION.USER_ACTION_STATUS)).to.eq(true);
  });

  describe('multi owner with threshold 2', async () => {
    it('user one create transaction, user one will see', async () => {
      const uuid = utils.getUUID();
      const transactionService = services('transactionService');
      const data = {
        currentConfirmationStep: undefined,
        approvalCount: 0,
        rejectionCount: 0,
        threshold: 2,
        loggedInUserId: uuid,
        confirmationUserId: uuid,
      };
      const result = transactionService.transactionConfirmationEligibility(data);
      expect(equals(result.sort(), [constants.TRANSACTION.USER_ACTION_STATUS.REJECT, constants.TRANSACTION.USER_ACTION_STATUS.APPROVE].sort())).to.eq(
        true
      );
    });

    it('user one approved the transaction, user one will see', async () => {
      const uuid = utils.getUUID();
      const transactionService = services('transactionService');
      const data = {
        currentConfirmationStep: constants.TRANSACTION.USER_ACTION_STATUS.APPROVE,
        approvalCount: 1,
        rejectionCount: 0,
        threshold: 2,
        loggedInUserId: uuid,
        confirmationUserId: uuid,
      };
      const result = transactionService.transactionConfirmationEligibility(data);
      console.log(result);
      expect(equals(result.sort(), [constants.TRANSACTION.USER_ACTION_STATUS.REJECT].sort())).to.eq(true);
    });

    it('user one reject the transaction, user one will see', async () => {
      const uuid = utils.getUUID();
      const transactionService = services('transactionService');
      const data = {
        currentConfirmationStep: constants.TRANSACTION.USER_ACTION_STATUS.REJECT,
        approvalCount: 0,
        rejectionCount: 1,
        threshold: 2,
        loggedInUserId: uuid,
        confirmationUserId: uuid,
      };
      const result = transactionService.transactionConfirmationEligibility(data);
      expect(equals(result.sort(), [constants.TRANSACTION.USER_ACTION_STATUS.APPROVE].sort())).to.eq(true);
    });

    it('user one approve,  user two will see', async () => {
      const uuid = utils.getUUID();
      const transactionService = services('transactionService');
      const data = {
        currentConfirmationStep: undefined,
        approvalCount: 1,
        rejectionCount: 0,
        threshold: 2,
        loggedInUserId: uuid,
        confirmationUserId: uuid,
      };
      const result = transactionService.transactionConfirmationEligibility(data);
      expect(equals(result.sort(), [constants.TRANSACTION.USER_ACTION_STATUS.REJECT, constants.TRANSACTION.USER_ACTION_STATUS.APPROVE].sort())).to.eq(
        true
      );
    });

    it('user one approve, user two approve, user two will see', async () => {
      const uuid = utils.getUUID();
      const transactionService = services('transactionService');
      const data = {
        currentConfirmationStep: constants.TRANSACTION.USER_ACTION_STATUS.APPROVE,
        approvalCount: 2,
        rejectionCount: 0,
        threshold: 2,
        loggedInUserId: uuid,
        confirmationUserId: uuid,
      };
      const result = transactionService.transactionConfirmationEligibility(data);
      console.log(result);
      expect(
        equals(result.sort(), [constants.TRANSACTION.USER_ACTION_STATUS.REJECT, constants.TRANSACTION.USER_ACTION_STATUS.APPROVE_EXECUTE].sort())
      ).to.eq(true);
    });

    it('user one approve, user two reject the transaction, user two will see', async () => {
      const uuid = utils.getUUID();
      const transactionService = services('transactionService');
      const data = {
        currentConfirmationStep: constants.TRANSACTION.USER_ACTION_STATUS.REJECT,
        approvalCount: 1,
        rejectionCount: 1,
        threshold: 2,
        loggedInUserId: uuid,
        confirmationUserId: uuid,
      };
      const result = transactionService.transactionConfirmationEligibility(data);
      expect(equals(result.sort(), [constants.TRANSACTION.USER_ACTION_STATUS.APPROVE].sort())).to.eq(true);
    });

    it('user one approve, user two approve, user one will see', async () => {
      const uuid = utils.getUUID();
      const transactionService = services('transactionService');
      const data = {
        currentConfirmationStep: constants.TRANSACTION.USER_ACTION_STATUS.APPROVE,
        approvalCount: 2,
        rejectionCount: 0,
        threshold: 2,
        loggedInUserId: uuid,
        confirmationUserId: uuid,
      };
      const result = transactionService.transactionConfirmationEligibility(data);
      console.log(result);
      expect(
        equals(result.sort(), [constants.TRANSACTION.USER_ACTION_STATUS.REJECT, constants.TRANSACTION.USER_ACTION_STATUS.APPROVE_EXECUTE].sort())
      ).to.eq(true);
    });

    it('user one approve, user two reject the transaction, user one will see', async () => {
      const uuid = utils.getUUID();
      const transactionService = services('transactionService');
      const data = {
        currentConfirmationStep: constants.TRANSACTION.USER_ACTION_STATUS.APPROVE,
        approvalCount: 1,
        rejectionCount: 1,
        threshold: 2,
        loggedInUserId: uuid,
        confirmationUserId: uuid,
      };
      const result = transactionService.transactionConfirmationEligibility(data);
      console.log(result);
      expect(
        equals(result.sort(), [constants.TRANSACTION.USER_ACTION_STATUS.REJECT, constants.TRANSACTION.USER_ACTION_STATUS.REJECT_EXECUTE].sort())
      ).to.eq(true);
    });
  });
});
