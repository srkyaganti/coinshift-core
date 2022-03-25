module.exports = (sequelize, DataTypes) => {
  const NotificationConfig = sequelize.define(
    'notification_config',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      name: {
        type: DataTypes.STRING, // notification name ex: Registraion
      },
      config: {
        type: DataTypes.JSON, // email or sms config like { subject: from: , to_expr: }
      },
      actionConfig: {
        type: DataTypes.JSON, // email or sms config like { subject: from: , to_expr: }
      },
      rule: {
        type: DataTypes.STRING, // class.type == 30
      },
      notificationType: {
        type: DataTypes.STRING, // email, sms, whatsapp
      },
      template: {
        type: DataTypes.STRING, // if sendgrid then sendgrid template id
      },
      templateType: {
        type: DataTypes.STRING, // exmaple - MEDIA
      },
      provider: {
        type: DataTypes.STRING, // sendgrid
      },
      defaultAccount: {
        type: DataTypes.STRING, // sendgrid1, sendgrid2
      },
      recordStatus: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      notificationCategoryMasterId: {
        type: DataTypes.TINYINT,
      },
    },
    {
      underscored: true,
      underscoredAll: true,
      timestamps: true,
      freezeTableName: true,
    }
  );

  NotificationConfig.associate = function (models) {
    NotificationConfig.belongsTo(models.notification_category_master, {
      foreignKey: 'notificationCategoryMasterId',
      targetKey: 'id',
    });
  };
  return NotificationConfig;
};
