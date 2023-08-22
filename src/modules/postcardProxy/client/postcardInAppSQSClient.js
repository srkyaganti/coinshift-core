const { define } = require('src/containerHelper');

module.exports = define(
  'postcardInAppSQSClient',
  ({
    notificationMsgFactory,
    postcardNotificationSender,
    organisationService,
    userService,
    organisationAccountService,
    eventService,
    transactionRepository,
    transactionNotesService,
    entityTaggingService,
    constants: { events, TRANSACTION },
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

    const notifyTransactionStateProgressed = async ({ data }) => {
      if (!data.transactionObj) {
        return;
      }

      const { transactionObj: myTx } = data;
      const { id: transactionId } = myTx;

      if (!myTx.organisationId) {
        return;
      }

      if (shouldSkipForTransactionStatus({ executionStatus: myTx.executionStatus })) {
        return;
      }

      const sortedTxUserActions = sortByUpdatedAt(myTx.transaction_user_actions);
      myTx.transaction_user_actions = sortedTxUserActions;
      const recentTxUserAction = sortedTxUserActions.length > 0 ? sortedTxUserActions[sortedTxUserActions.length - 1] : null;
      let user = null;
      if (recentTxUserAction) {
        user = recentTxUserAction.user;
      } else {
        user = await userService.findUserByUserId(myTx.proposedBy);
      }

      // TODO: if recent user action is APPROVE_EXECUTE && user-action as APPROVE does not exist -> emit extra event for approval action / same for rejection.
      await injectOrgAccountIntoTxObj({ accountId: myTx.accountId, organisationId: myTx.organisationId, transactionObj: myTx });

      const organisation = await organisationService.findOrganizationByOrganizationId(myTx.organisationId);
      user.organisation = organisation.get({ plain: true });

      const tags = await entityTaggingService.getResourceTagByEntityIdsOrganisationId({
        ids: [transactionId],
        organisationId: myTx.organisationId,
      });
      myTx.tags = tags.size > 0 ? Array.from(...tags.values()) : [];

      const transactionNote = await transactionNotesService.getTransactionByTransactionIdOrgId({
        transactionId,
        organisationId: myTx.organisationId,
      });
      if (transactionNote) {
        myTx.notes = transactionNote?.[0]?.notes;
      }

      const message = await notificationMsgFactory.generateTransactionNotificationMsg({ transactionInfo: myTx, user, recentTxUserAction });
      if (!message) {
        return;
      }

      await postcardNotificationSender.publish(message.notification_type, message);
      return message;
    };

    return {
      notifyTransactionStateProgressed: eventService.subscribeToAppEvent(
        [events.POSTCARD_CLIENT.TRANSACTION_STATUS_CHANGED],
        notifyTransactionStateProgressed
      ),
    };
  }
);
