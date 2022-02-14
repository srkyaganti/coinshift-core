const { bulkCreate, updateContact } = require('../validators/schemas/contact');

const MODULE = 'CONTACTS';

module.exports = {
  post: {
    '/V1/contacts/bulk': { schema: bulkCreate, module: MODULE, action: 'BULK_INSERT_CONTACTS' },
  },
  put: {
    '/V1/contacts/:contactId': { schema: updateContact, module: MODULE, action: 'UPDATE_CONTACT' },
  },
  get: {
    '/V1/contacts': { module: MODULE, action: 'LIST_CONTACTS' },
  },
};
