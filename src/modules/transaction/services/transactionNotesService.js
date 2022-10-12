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

  const checkNotesExistenceAndCreateNotes = async ({ transactionId, notes, organisationId, userId }) => {
    const transactionNote = await getTransactionByTransactionIdOrgId({ transactionId, organisationId });
    if (transactionNote.length === 0) {
      // create tx notes
      await createTransactionNotes({
        notes,
        transactionId,
        organisationId,
        createdBy: userId,
      });
    }
  };

  return {
    createTransactionNotes,
    getTransactionByTransactionIdOrgId,
    createOrUpdate,
    checkNotesExistenceAndCreateNotes,
  };
});
