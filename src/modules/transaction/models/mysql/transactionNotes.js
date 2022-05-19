module.exports = (sequelize, DataTypes) => {
  const TransactionNotes = sequelize.define(
    'transaction_note',
    {
      id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true, allowNull: false },
      transactionId: { type: DataTypes.UUID, allowNull: false, unique: 'unique_transaction_notes' },
      notes: { type: DataTypes.STRING, allowNull: true },
      organisationId: { type: DataTypes.UUID, allowNull: false, unique: 'unique_transaction_notes' },
      createdBy: { type: DataTypes.UUID, allowNull: true },
    },
    { underscored: true, underscoredAll: true, timestamps: true }
  );

  TransactionNotes.associate = function (models) {
    TransactionNotes.belongsTo(models.transaction, {
      foreignKey: 'transactionId',
    });
  };

  return TransactionNotes;
};
