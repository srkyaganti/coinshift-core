const { define } = require('src/containerHelper');
const { FE_TX_APPLICABLE_ACTIONS } = require('./constants');

module.exports = define(
  'notificationMsgFactory',
  ({ constants: { POSTCARD_SERVICE, TRANSACTION }, transactionNotificationBuilder, gnosisService, transactionUserService }) => {
    const { NOTIFICATION_TYPES } = POSTCARD_SERVICE;
    const TransactionNotificationBuilder = transactionNotificationBuilder.TransactionNotificationBuilder;

    const detectNotificationType = (executionStatus, userActionStatus) => {
      const { EXECUTION_STATUS, USER_ACTION_STATUS } = TRANSACTION;
      const notificationTypeMapping = {
        [EXECUTION_STATUS.PROPOSAL]: {
          [null]: NOTIFICATION_TYPES.PROPOSAL_CREATED,
        },
        [EXECUTION_STATUS.DISCARD]: {
          [USER_ACTION_STATUS.PROPOSAL_DISCARD]: NOTIFICATION_TYPES.PROPOSAL_DISCARDED,
        },
        [EXECUTION_STATUS.CREATED]: {
          [USER_ACTION_STATUS.APPROVE]: NOTIFICATION_TYPES.TRANSACTION_APPROVAL_SIGNED,
          [USER_ACTION_STATUS.REJECT]: NOTIFICATION_TYPES.TRANSACTION_REJECTION_SIGNED,
        },
        [EXECUTION_STATUS.SUBMITTED]: {
          default: NOTIFICATION_TYPES.TRANSACTION_SUBMITTED,
        },
        [EXECUTION_STATUS.SUCCESSFUL]: {
          [USER_ACTION_STATUS.APPROVE_EXECUTE]: NOTIFICATION_TYPES.TRANSACTION_APPROVAL_SUCCEEDED,
        },
        [EXECUTION_STATUS.REJECTED]: {
          [USER_ACTION_STATUS.REJECT_EXECUTE]: NOTIFICATION_TYPES.TRANSACTION_REJECTION_SUCCEEDED,
        },
        [EXECUTION_STATUS.FAILED]: {
          default: NOTIFICATION_TYPES.TRANSACTION_FAILED,
        },
      };

      const actionStatusMapping = notificationTypeMapping[executionStatus];
      const notificationType = actionStatusMapping ? actionStatusMapping[userActionStatus] || actionStatusMapping.default : undefined;

      if (!notificationType) {
        throw new Error(`Unable to determine notification type for executionStatus "${executionStatus}" and userActionStatus "${userActionStatus}"`);
      }

      return notificationType;
    };

    const notificationTypes = {
      [NOTIFICATION_TYPES.PROPOSAL_CREATED]: function ({ transactionInfo, user, notificationType, accountSignersThreshold }) {
        let builder = new TransactionNotificationBuilder();
        const notification = builder
          .setBaseProps({ transactionInfo, user, notificationType, accountSignersThreshold })
          .setRequiredSigners()
          .setLearnMoreURL()
          .setApplicableActions([FE_TX_APPLICABLE_ACTIONS.APPROVE_PROPOSAL, FE_TX_APPLICABLE_ACTIONS.DISCARD_PROPOSAL])
          .build();
        return notification;
      },
      [NOTIFICATION_TYPES.PROPOSAL_DISCARDED]: function ({ transactionInfo, user, notificationType, accountSignersThreshold }) {
        const builder = new TransactionNotificationBuilder();
        const notification = builder
          .setBaseProps({ transactionInfo, user, notificationType, accountSignersThreshold })
          .setRequiredSigners()
          .setApplicableActions([])
          .build();
        return notification;
      },
      [NOTIFICATION_TYPES.TRANSACTION_APPROVAL_SIGNED]: function ({ transactionInfo, user, notificationType, accountSignersThreshold }) {
        const builder = new TransactionNotificationBuilder();
        const notification = builder
          .setBaseProps({ transactionInfo, user, notificationType, accountSignersThreshold })
          .setRequiredSigners()
          .setApprovals()
          .setRejections()
          .setApplicableActions([FE_TX_APPLICABLE_ACTIONS.APPROVE, FE_TX_APPLICABLE_ACTIONS.REJECT])
          .build();
        return notification;
      },
      [NOTIFICATION_TYPES.TRANSACTION_REJECTION_SIGNED]: function ({ transactionInfo, user, notificationType, accountSignersThreshold }) {
        const builder = new TransactionNotificationBuilder();
        const notification = builder
          .setBaseProps({ transactionInfo, user, notificationType, accountSignersThreshold })
          .setRequiredSigners()
          .setApprovals()
          .setRejections()
          .setApplicableActions([FE_TX_APPLICABLE_ACTIONS.APPROVE, FE_TX_APPLICABLE_ACTIONS.REJECT])
          .build();
        return notification;
      },
      [NOTIFICATION_TYPES.TRANSACTION_SUBMITTED]: function ({ transactionInfo, user, notificationType, accountSignersThreshold }) {
        const builder = new TransactionNotificationBuilder();
        const notification = builder
          .setBaseProps({ transactionInfo, user, notificationType, accountSignersThreshold })
          .setApplicableActions([FE_TX_APPLICABLE_ACTIONS.VIEW_TRANSACTION])
          .build();
        return notification;
      },
      [NOTIFICATION_TYPES.TRANSACTION_APPROVAL_SUCCEEDED]: function ({ transactionInfo, user, notificationType, accountSignersThreshold }) {
        const builder = new TransactionNotificationBuilder();
        const notification = builder
          .setBaseProps({ transactionInfo, user, notificationType, accountSignersThreshold })
          .setApplicableActions([FE_TX_APPLICABLE_ACTIONS.VIEW_TRANSACTION])
          .build();
        return notification;
      },
      [NOTIFICATION_TYPES.TRANSACTION_REJECTION_SUCCEEDED]: function ({ transactionInfo, user, notificationType, accountSignersThreshold }) {
        const builder = new TransactionNotificationBuilder();
        const notification = builder
          .setBaseProps({ transactionInfo, user, notificationType, accountSignersThreshold })
          .setApplicableActions([FE_TX_APPLICABLE_ACTIONS.VIEW_TRANSACTION])
          .build();
        return notification;
      },
      [NOTIFICATION_TYPES.TRANSACTION_FAILED]: function ({ transactionInfo, user, notificationType, accountSignersThreshold }) {
        const builder = new TransactionNotificationBuilder();
        const notification = builder
          .setBaseProps({ transactionInfo, user, notificationType, accountSignersThreshold })
          .setFailureLearnMoreURL()
          .setApplicableActions([FE_TX_APPLICABLE_ACTIONS.VIEW_TRANSACTION])
          .build();
        return notification;
      },
    };

    const getAccountThreshold = async ({ accountAddress, networkId }) => {
      const safeOwnersResult = await gnosisService.getSafeOwners({
        requests: [{ safeAddress: accountAddress, networkId: networkId }],
      });
      const { threshold } = safeOwnersResult[accountAddress][networkId];
      return threshold;
    };

    const sortByUpdatedAt = (transactionUserActions) => {
      return transactionUserActions.sort((a, b) => {
        const dateA = new Date(a.updatedAt);
        const dateB = new Date(b.updatedAt);

        return dateA - dateB;
      });
    };

    async function generateTransactionNotificationMsg({ transactionInfo, user }) {
      transactionInfo.transaction_user_actions = await transactionUserService.getUserActionsForTransactionId(transactionInfo.id);
      transactionInfo.transaction_user_actions = sortByUpdatedAt(transactionInfo.transaction_user_actions);
      const txUserActions = transactionInfo.transaction_user_actions;
      const recentTxUserAction = txUserActions.length > 0 ? txUserActions[txUserActions.length - 1] : null;
      const notificationType = detectNotificationType(transactionInfo.executionStatus, recentTxUserAction ? recentTxUserAction.action : null);

      const { accountAddress, networkId } = transactionInfo.account;
      const accountSignersThreshold = await getAccountThreshold({ accountAddress, networkId });

      return notificationTypes[notificationType]({ transactionInfo, user, notificationType, accountSignersThreshold });
    }

    return {
      generateTransactionNotificationMsg,
    };
  }
);
