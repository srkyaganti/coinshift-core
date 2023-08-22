const { define } = require('src/containerHelper');

module.exports = define(
  'postcardClient',
  ({
    notificationMsgFactory,
    postcardNotificationSender,
    organisationService,
    userService,
    organisationAccountService,
    transactionNotesService,
    entityTaggingService,
    constants: { TRANSACTION },
  }) => {
    const sortByUpdatedAt = (transactionUserActions) =>
      transactionUserActions.sort((a, b) => {
        const dateA = new Date(a.updatedAt);
        const dateB = new Date(b.updatedAt);

        return dateA - dateB;
      });

    const shouldSkipForTransactionStatus = ({ executionStatus }) => {
      const { EXECUTION_STATUS } = TRANSACTION;
      return executionStatus == null || executionStatus === EXECUTION_STATUS.SUBMITTED || executionStatus === EXECUTION_STATUS.NOT_EXECUTABLE;
    };

    const injectOrgAccountIntoTxObj = async ({ accountId, organisationId, transactionObj }) => {
      const organisationAccount = await organisationAccountService.findOrganizationAccount(['id', 'accountName'], {
        accountId,
        organisationId,
        isActive: true,
      });
      transactionObj.organisationAccount = organisationAccount;
    };

    const notifyTransactionStateProgressed = async ({ transactionObj }) => {
      if (!transactionObj) {
        return null;
      }

      const { id: transactionId } = transactionObj;

      if (!transactionObj.organisationId) {
        return null;
      }

      if (shouldSkipForTransactionStatus({ executionStatus: transactionObj.executionStatus })) {
        return null;
      }

      const sortedTxUserActions = sortByUpdatedAt(transactionObj.transaction_user_actions);
      transactionObj.transaction_user_actions = sortedTxUserActions;
      const recentTxUserAction = sortedTxUserActions.length > 0 ? sortedTxUserActions[sortedTxUserActions.length - 1] : null;
      let user = null;
      if (recentTxUserAction) {
        user = recentTxUserAction.user;
      } else {
        user = await userService.findUserByUserId(transactionObj.proposedBy);
      }

      await injectOrgAccountIntoTxObj({
        accountId: transactionObj.accountId,
        organisationId: transactionObj.organisationId,
        transactionObj: transactionObj,
      });

      const organisation = await organisationService.findOrganizationByOrganizationId(transactionObj.organisationId);
      user.organisation = organisation.get({ plain: true });

      const tags = await entityTaggingService.getResourceTagByEntityIdsOrganisationId({
        ids: [transactionId],
        organisationId: transactionObj.organisationId,
      });
      transactionObj.tags = tags.size > 0 ? Array.from(...tags.values()) : [];

      const transactionNote = await transactionNotesService.getTransactionByTransactionIdOrgId({
        transactionId,
        organisationId: transactionObj.organisationId,
      });
      if (transactionNote) {
        transactionObj.notes = transactionNote?.[0]?.notes;
      }

      const message = await notificationMsgFactory.generateTransactionNotificationMsg({ transactionInfo: transactionObj, user, recentTxUserAction });
      if (!message) {
        return null;
      }

      await postcardNotificationSender.publish(message.notification_type, message);
      return message;
    };

    return {
      notifyTransactionStateProgressed,
    };
  }
);
