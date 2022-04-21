module.exports = (sequelize, DataTypes) => {
  const NotificationConfig = sequelize.define(
    'notification_logs',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      notificationName: {
        type: DataTypes.STRING, // notification name ex: Registraion
      },
      notificationType: {
        type: DataTypes.STRING, // email, sms, whatsapp
      },
      notificationContent: {
        type: DataTypes.STRING, // exmaple - id for some provider or content
      },
      recieverId: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      payload: {
        type: DataTypes.JSON,
      },
      organisationId: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      senderId: {
        type: DataTypes.UUID,
        allowNull: true,
      },
      provider: {
        type: DataTypes.STRING,
      },
      renderType: {
        type: DataTypes.STRING,
      },
      reason: {
        type: DataTypes.STRING,
      },
      status: {
        type: DataTypes.STRING, // sendgrid
      },
      subStatus: {
        type: DataTypes.STRING, // sendgrid
      },
    },
    {
      underscored: true,
      underscoredAll: true,
      timestamps: true,
      freezeTableName: true,
    }
  );
  return NotificationConfig;
};
