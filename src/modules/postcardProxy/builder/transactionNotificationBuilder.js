const { define } = require('src/containerHelper');
const { NOTIFIED_USER_ACTIONS, TRANSACTION_TYPES_DISPLAYED_VALUES } = require('./constants');

module.exports = define(
  'transactionNotificationBuilder',
  ({ constants: { URLS, POSTCARD_SERVICE, TRANSACTION, MISSING_IMPLEMENTATION, ACCOUNT }, CustomError, config, utils }) => {
    const COINSHIFT_BASE_URL = config.coinshiftV2.baseUrl;
    const COINSHIFT_BLOG_URL = config.coinshiftV2.blogUrl;
    const COINSHIFT_DOCS_URL = config.coinshiftV2.docsUrl;

    function TransactionNotificationBuilder() {
      this.notification = {};
      this.input = {};

      this.setBaseProps = function ({ transactionInfo, user, notificationType, accountSignersThreshold }) {
        this.input.transaction = transactionInfo;
        this.input.user = user;
        this.input.org = user.organisation;
        this.input.account = transactionInfo.account;
        this.input.notificationType = notificationType;
        this.input.accountSignersThreshold = accountSignersThreshold;

        this.notification.transaction_type = this.getTransactionTypeDisplayedValue(this.input.transaction.transactionType);
        this.notification.labels = this.input.transaction.tags.map((t) => t.label).join(', ');
        this.notification.notes = this.input.transaction.notes ? this.input.transaction.notes : '';
        this.notification.view_tx_deep_link = `${COINSHIFT_BASE_URL}/organisations/${this.input.org.slug}/transactions/${this.input.transaction.id}`;

        this.setUser(this.input.user);
        this.setAccount(this.input.account, this.input.org, this.input.transaction.organisationAccount);
        this.setTimestamp(notificationType);

        return this;
      };

      this.getTransactionTypeDisplayedValue = (transactionType) => {
        const displayedValue = TRANSACTION_TYPES_DISPLAYED_VALUES[transactionType];
        if (!displayedValue) {
          throw new Error(`displayed_values does not match transaction_types`);
        }
        return displayedValue;
      };

      this.setUser = function (user) {
        const { walletAddress, name } = user;

        const shortAddress = utils.generateShortAddressForDisplay(walletAddress);

        this.notification.performed_by_user = {
          address: walletAddress,
          name,
          display_name: `${name} (${shortAddress})`,
        };

        return this;
      };

      this.setAccount = function (account, org, orgAccount) {
        const { accountAddress, networkId } = account;
        const { accountName } = orgAccount;
        const { name: orgName } = org;
        const shortAddress = utils.generateShortAddressForDisplay(accountAddress);
        const displayName = `${accountName ?? ACCOUNT.NAME} (${shortAddress})`;

        this.notification.account = {
          address: accountAddress,
          network: networkId,
          name: displayName,
          org_name: orgName,
        };

        return this;
      };

      this.setRequiredSigners = function () {
        this.notification.required_signers = this.input.accountSignersThreshold;
        return this;
      };

      this.setApplicableActions = function (applicableActionNames) {
        const txId = this.input.transaction.id;
        const orgSlug = this.input.org.slug;

        this.notification.applicable_actions = [];
        applicableActionNames.forEach((actionName) => {
          switch (actionName) {
            case NOTIFIED_USER_ACTIONS.APPROVE_PROPOSAL:
              this.notification.applicable_actions.push({
                key: actionName,
                title: 'Approve Proposal',
                url: `${COINSHIFT_BASE_URL}/organisations/${orgSlug}/transactions/${txId}?source=postcard`,
              });
              break;
            case NOTIFIED_USER_ACTIONS.DISCARD_PROPOSAL:
              this.notification.applicable_actions.push({
                key: actionName,
                title: 'Discard Proposal',
                url: `${COINSHIFT_BASE_URL}/organisations/${orgSlug}/transactions/${txId}?source=postcard`,
              });
              break;
            case NOTIFIED_USER_ACTIONS.APPROVE:
              this.notification.applicable_actions.push({
                key: actionName,
                title: 'Approve',
                url: `${COINSHIFT_BASE_URL}/organisations/${orgSlug}/transactions/${txId}?tab=approve&source=postcard`,
              });
              break;
            case NOTIFIED_USER_ACTIONS.REJECT:
              this.notification.applicable_actions.push({
                key: actionName,
                title: 'Reject',
                url: `${COINSHIFT_BASE_URL}/organisations/${orgSlug}/transactions/${txId}?tab=reject&source=postcard`,
              });
              break;
            case NOTIFIED_USER_ACTIONS.VIEW_TRANSACTION:
              this.notification.applicable_actions.push({
                key: actionName,
                title: 'View Transaction',
                url: `${COINSHIFT_BASE_URL}/organisations/${orgSlug}/transactions/${txId}?source=postcard`,
              });
              break;
            default:
              throw new CustomError(MISSING_IMPLEMENTATION.code);
          }
        });

        return this;
      };

      this.setApprovals = function () {
        const txUserActions = this.input.transaction.transaction_user_actions;
        this.notification.approvals = txUserActions.filter((userAction) => userAction.action === TRANSACTION.USER_ACTION_STATUS.APPROVE).length;
        return this;
      };

      this.setRejections = function () {
        const txUserActions = this.input.transaction.transaction_user_actions;
        this.notification.rejections = txUserActions.filter((userAction) => userAction.action === TRANSACTION.USER_ACTION_STATUS.REJECT).length;
        return this;
      };

      this.setLearnMoreURL = function () {
        this.notification.learn_more_url = `${COINSHIFT_BLOG_URL}/${URLS.BLOG_FEATURE_PROPOSALS}?source=postcard`;
        return this;
      };

      this.setFailureLearnMoreURL = function () {
        this.notification.learn_more_url = `${COINSHIFT_DOCS_URL}/${URLS.DOCS_FAQ_FAILED_TX}?source=postcard`;
        return this;
      };

      this.setTimestamp = function (notificationType) {
        const proposalCreatedType = POSTCARD_SERVICE.NOTIFICATION_TYPES.PROPOSAL_CREATED;
        const actionUpdatedTypes = [
          POSTCARD_SERVICE.NOTIFICATION_TYPES.PROPOSAL_DISCARDED,
          POSTCARD_SERVICE.NOTIFICATION_TYPES.TRANSACTION_APPROVAL_SIGNED,
          POSTCARD_SERVICE.NOTIFICATION_TYPES.TRANSACTION_REJECTION_SIGNED,
        ];
        const transactionExecutedTypes = [
          POSTCARD_SERVICE.NOTIFICATION_TYPES.TRANSACTION_APPROVAL_SUCCEEDED,
          POSTCARD_SERVICE.NOTIFICATION_TYPES.TRANSACTION_REJECTION_SUCCEEDED,
          POSTCARD_SERVICE.NOTIFICATION_TYPES.TRANSACTION_FAILED,
        ];

        const txUserActions = this.input.transaction.transaction_user_actions;
        const recentTxUserAction = txUserActions[txUserActions.length - 1];

        if (notificationType === proposalCreatedType) {
          this.notification.timestamp = this.input.transaction.proposedAt;
        } else if (actionUpdatedTypes.includes(notificationType)) {
          this.notification.timestamp = recentTxUserAction.updatedAt;
        } else if (transactionExecutedTypes.includes(notificationType)) {
          this.notification.timestamp = this.input.transaction.executedAt;
        }
        return this;
      };

      this.build = function () {
        return {
          organisation_id: this.input.org.id,
          account_id: this.input.transaction.accountId,
          notification_type: this.input.notificationType,
          data: this.notification,
        };
      };
    }

    return {
      TransactionNotificationBuilder,
    };
  }
);
