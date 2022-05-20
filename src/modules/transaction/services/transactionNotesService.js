const { define } = require('src/containerHelper');

module.exports = define('transactionNotesService', ({ transactionNotesRepository }) => {
  const createTransactionNotes = (data) => transactionNotesRepository.create(data);

  const updateTransactionNotes = (data, whereClause) => transactionNotesRepository.update(data, whereClause);

  const getTransactionByTransactionIdOrgId = ({ transactionId, organisationId }) =>
    transactionNotesRepository.findAllBy(['createdBy', 'created_at', 'id', 'notes', 'transactionId'], { transactionId, organisationId });

  const createOrUpdate = async (data) => {
    const { transactionId, organisationId, notes } = data;
    const transactionNoteExist = await transactionNotesRepository.findBy(['id'], { transactionId, organisationId });
    if (!transactionNoteExist) {
      await createTransactionNotes(data);
    } else {
      const whereClause = {
        transactionId,
        organisationId,
      };
      await updateTransactionNotes({ notes }, whereClause);
    }
  };

  return {
    createTransactionNotes,
    getTransactionByTransactionIdOrgId,
    createOrUpdate,
  };
});
