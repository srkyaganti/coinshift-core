const { define } = require('src/containerHelper');

module.exports = define('resourceTaggingUtilService', ({ container }) => {
  const validateResourceDef = async (entityId, entityType) => {
    const { contactService, transactionService } = container.cradle;
    let existingEntityId = '';
    switch (entityType) {
      case 'CONTACT': {
        const contact = await contactService.getContactById(entityId);
        existingEntityId = contact?.id;
        break;
      }
      case 'TRANSACTION': {
        const transaction = await transactionService.findTransactionById(['id'], entityId);
        existingEntityId = transaction?.id;
        break;
      }
      default:
        break;
    }
    return existingEntityId === entityId;
  };

  return {
    validateResourceDef,
  };
});
