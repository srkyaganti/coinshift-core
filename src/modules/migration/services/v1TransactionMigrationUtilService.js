const { define } = require('src/containerHelper');

module.exports = define(
  'v1TransactionMigrationUtilService',
  ({ nativeTokenUtilService, transactionNotesService, entityTaggingService, networkTokenService, config, constants: { TRANSACTION, TAG_TYPES } }) => {
    const formMassPayoutTxOperationData = async ({ to, networkId, transactionId, organisationId }) => {
      const txOperations = [];
      // get tokens info from network token table
      const nativeTokenInfo = nativeTokenUtilService.getNativeTokenInfo(networkId);
      const symbols = to.map(({ tokenName }) => tokenName);
      let symbolMap = await networkTokenService.getSymbolMap({ symbol: symbols, networkId });

      for (const operation of to) {
        if (operation?.receivers) {
          for (const receiver of operation.receivers) {
            const networkToken = symbolMap.get(operation.tokenName) ?? nativeTokenInfo;
            const tokenObj = {
              address: networkToken?.address,
              logoUrl: networkToken?.logoUrl ?? config.networks[networkId].token.defaultLogo,
            };
            txOperations.push({
              transactionId,
              type: TRANSACTION.OPERATIONS.ERC20_OUTGOING,
              isActive: 1,
              details: {
                to: receiver.address,
                amount: receiver.tokenValue,
                fiatBalance: receiver.fiatValue,
                token: { symbol: operation.tokenName, ...tokenObj, networkId },
              },
              transaction_operation_metadata: {
                metadata: {
                  name: receiver.name,
                  tags: [{ value: receiver.departmentName ?? '', label: receiver.departmentName ?? '' }],
                  amount: receiver.tokenValue,
                  version: 'V1',
                  fiatAmount: receiver.fiatValue,
                  denomination: 'TOKEN',
                  fiatCurrency: 'USD', // @rohith can we ignore batch for now.
                },
                organisationId,
              },
            });
          }
        } else {
          symbolMap = await networkTokenService.getSymbolMap({ symbol: operation.salaryToken, networkId });

          // handle different object definition in v1
          const networkToken = symbolMap.get(operation.salaryToken) ?? nativeTokenInfo;
          const tokenObj = {
            address: networkToken?.address,
            logoUrl: networkToken?.logoUrl ?? config.networks[networkId].token.defaultLogo,
          };
          txOperations.push({
            transactionId,
            type: TRANSACTION.OPERATIONS.ERC20_OUTGOING,
            isActive: 1,
            details: {
              to: operation.address,
              amount: operation.salaryAmount,
              fiatBalance: operation.usd,
              token: { symbol: operation.salaryToken, ...tokenObj, networkId },
            },
            transaction_operation_metadata: {
              metadata: {
                name: operation?.name,
                tags: [{ value: operation?.departmentName ?? '', label: operation?.departmentName ?? '' }],
                amount: operation.salaryAmount,
                version: 'V1',
                fiatAmount: operation.usd,
                denomination: 'TOKEN',
                fiatCurrency: 'USD', // @rohith can we ignore batch for now.
              },
              organisationId,
            },
          });
        }
      }
      return txOperations;
    };

    const _ownerManagementMetaInfoOperations = ({ operationName, metaInfoLabels, operation }) => {
      let { metaInfo, details } = {};
      switch (operationName) {
        case TRANSACTION.OPERATIONS.ADD_OWNER: {
          metaInfo = {
            tags: metaInfoLabels,
            version: 'V1',
            newOwner: operation.newOwner.address,
            newThreshold: Number(operation.newThreshold),
            // oldThreshold: Number(operation.newThreshold), // dont have old threshold
            newOwnersCount: Number(operation.ownersCount),
            oldOwnersCount: Number(operation.ownersCount) - 1,
          };
          details = {
            owner: operation.newOwner.address,
            threshold: operation.newOwner.threshold,
          };
          break;
        }
        case TRANSACTION.OPERATIONS.CHANGE_THRESHOLD: {
          metaInfo = {
            tags: metaInfoLabels,
            version: 'V1',
            newThreshold: Number(operation.newThreshold),
            oldThreshold: Number(operation.threshold),
            ownersCount: Number(operation.safeOwners),
          };
          details = {
            threshold: operation.newThreshold,
          };
          break;
        }
        case TRANSACTION.OPERATIONS.REPLACE_OWNER: {
          metaInfo = {
            tags: metaInfoLabels,
            version: 'V1',
            newOwner: operation.newOwner.address,
            oldOwner: operation.oldOwner.address,
          };
          details = { newOwner: operation.newOwner.address, oldOwner: operation.oldOwner.address };
          break;
        }
        case TRANSACTION.OPERATIONS.REMOVE_OWNER: {
          metaInfo = {
            tags: metaInfoLabels,
            version: 'V1',
            oldOwner: operation.deletedOwner.address,
            newThreshold: operation.newThreshold,
            oldOwnerName: operation.deletedOwner.name,
            // oldThreshold: 1,
            newOwnersCount: operation.ownersCount,
            oldOwnersCount: operation.ownersCount + 1,
          };
          details = { owner: operation.deletedOwner.address, threshold: operation.newThreshold };
          break;
        }
        default:
          break;
      }
      return { metaInfo, details };
    };

    const ownerManagementTxOperationData = async ({ labels, to, networkId, transactionId, organisationId, operationName }) => {
      const txOperations = [];
      const metaInfoLabels = labels.map((e) => ({ label: e.labelId, value: e.name }));
      for (const operation of to) {
        const { metaInfo, details } = _ownerManagementMetaInfoOperations({ operationName, metaInfoLabels, operation });
        txOperations.push({
          transactionId,
          type: TRANSACTION.OPERATIONS.ERC20_OUTGOING,
          isActive: 1,
          details,
          transaction_operation_metadata: { metadata: metaInfo, organisationId },
        });
      }
      return txOperations;
    };

    const createTransactionNotesLabels = async ({ labels, transactionId, notes, organisationId, user }) => {
      const v1Labels = labels.map((label) => label.name);
      // create note - Done
      await transactionNotesService.checkNotesExistenceAndCreateNotes({ transactionId, notes, organisationId, userId: user.id });
      // create tx labels - Done
      await entityTaggingService.addResourceTagging({
        entityId: transactionId,
        entityType: TAG_TYPES.TRANSACTION,
        tagNames: v1Labels,
        validate: true,
        organisationId,
        isV1Migration: true,
      });
    };

    return { formMassPayoutTxOperationData, ownerManagementTxOperationData, createTransactionNotesLabels };
  }
);
