CREATE TABLE `v1_migration` (
  `id` char(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `organisation_id` char(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `account_id` char(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `user_id` char(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `signature` varchar(255) DEFAULT NULL,
  `encryption_key` text,
  `migration_status` enum('PENDING','STARTED','COMPLETED','FAILED') NOT NULL DEFAULT 'PENDING',
  `contact_migration` enum('PENDING','STARTED','COMPLETED','FAILED') NOT NULL DEFAULT 'PENDING',
  `transaction_migration` enum('PENDING','STARTED','COMPLETED','FAILED') NOT NULL DEFAULT 'PENDING',
  `retry_count` int default 0,
  `created_by` char(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL,
  `updated_by` char(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL,
  `created_at` datetime NOT NULL,
  `updated_at` datetime NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `organisation_account` (`organisation_id`,`account_id`)
);

CREATE TABLE `transaction_operation_metadata` (
  `id` char(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `transaction_operation_id` char(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `metadata` json NOT NULL,
  `organisation_id` char(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `created_by` char(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL,
  `created_at` datetime NOT NULL,
  `updated_at` datetime NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_transaction_metadata` (`transaction_operation_id`,`organisation_id`),
  CONSTRAINT `transaction_operation_metadata_ibfk_1` FOREIGN KEY (`transaction_operation_id`) REFERENCES `transaction_operation` (`id`) ON UPDATE CASCADE
);

ALTER TABLE `coinshift_core`.`transaction` 
CHANGE COLUMN `origin` `origin` ENUM('GNOSIS_API', 'MULTISAFE_CORE', 'COINSHIFT_CORE', 'ZAPPER', 'SUPERFLUID', 'COINSHIFT_CORE_V1') NOT NULL;

INSERT INTO `notification_config` (`id`, `name`, `config`, `action_config`, `rule`, `notification_type`, `template`, `template_type`, `record_status`, `created_at`, `updated_at`) VALUES (uuid(), 'V1_MIGRATION_IN_PROGRESS', '{\"variables\": [{\"key\": \"slug\", \"valueExpr\": \"organisation.slug\"}, {\"key\": \"senderId\", \"valueExpr\": \"user.id\"}, {\"key\": \"userId\", \"valueExpr\": \"userId\"}, {\"key\": \"name\", \"valueExpr\": \"user.name\"}, {\"key\": \"accountName\", \"valueExpr\": \"account.name\"}, {\"key\": \"accountAddress\", \"valueExpr\": \"account.accountAddress\"}, {\"key\": \"networkShortName\", \"valueExpr\": \"network.networkShortName\"}, {\"key\": \"organisationId\", \"valueExpr\": \"organisation.id\"}, {\"key\": \"renderType\", \"valueExpr\": \"\'BELL\'\"}, {\"key\": \"title\", \"valueExpr\": \"\'Migration In Progress\'\"}, {\"key\": \"actionName\", \"valueExpr\": \"\'MIGRATION_IN_PROGRESS\'\"}]}', '{}', '1', 'push', 'Your data is being migrated from Coinshift V1', 'TEXT', '1', '2022-09-26 10:59:01', '2022-09-26 10:59:01');
INSERT INTO `notification_config` (`id`, `name`, `config`, `action_config`, `rule`, `notification_type`, `template_type`, `record_status`, `created_at`, `updated_at`) VALUES (uuid(), 'V1_MIGRATION_COMPLETED', '{\"variables\": [{\"key\": \"slug\", \"valueExpr\": \"organisation.slug\"}, {\"key\": \"senderId\", \"valueExpr\": \"user.id\"}, {\"key\": \"userId\", \"valueExpr\": \"userId\"}, {\"key\": \"name\", \"valueExpr\": \"user.name\"}, {\"key\": \"accountId\", \"valueExpr\": \"account.id\"}, {\"key\": \"accountName\", \"valueExpr\": \"account.name\"}, {\"key\": \"accountAddress\", \"valueExpr\": \"account.accountAddress\"}, {\"key\": \"networkShortName\", \"valueExpr\": \"network.networkShortName\"}, {\"key\": \"organisationId\", \"valueExpr\": \"organisation.id\"}, {\"key\": \"renderType\", \"valueExpr\": \"\'BELL\'\"}, {\"key\": \"event\", \"valueExpr\": \"\'DATA_MIGRATION_COMPLETED\'\"}, {\"key\": \"description\", \"valueExpr\": \"\'V1 migration completed\'\"}, {\"key\": \"title\", \"valueExpr\": \"\'Migration Completed\'\"}, {\"key\": \"actionName\", \"valueExpr\": \"\'MIGRATION_COMPLETED\'\"}]}', '{}', '1', 'slack', 'TEXT', '1', '2022-09-26 10:59:01', '2022-09-26 10:59:01');
INSERT INTO `notification_config` (`id`, `name`, `config`, `action_config`, `rule`, `notification_type`, `template`, `template_type`, `record_status`, `created_at`, `updated_at`) VALUES (uuid(), 'V1_MIGRATION_FAILED', '{\"variables\": [{\"key\": \"slug\", \"valueExpr\": \"organisation.slug\"}, {\"key\": \"senderId\", \"valueExpr\": \"user.id\"}, {\"key\": \"userId\", \"valueExpr\": \"userId\"}, {\"key\": \"name\", \"valueExpr\": \"user.name\"}, {\"key\": \"accountName\", \"valueExpr\": \"account.name\"}, {\"key\": \"accountAddress\", \"valueExpr\": \"account.accountAddress\"}, {\"key\": \"networkShortName\", \"valueExpr\": \"network.networkShortName\"}, {\"key\": \"organisationId\", \"valueExpr\": \"organisation.id\"}, {\"key\": \"renderType\", \"valueExpr\": \"\'BELL\'\"}, {\"key\": \"title\", \"valueExpr\": \"\'Migration Failed\'\"}, {\"key\": \"actionName\", \"valueExpr\": \"\'MIGRATION_COMPLETE\'\"}]}', '{}', '1', 'push', 'Your data migration from Coinshift V1 is failed', 'TEXT', '1', '2022-09-26 10:59:01', '2022-09-26 10:59:01');
INSERT INTO `notification_config` (`id`, `name`, `config`, `action_config`, `rule`, `notification_type`, `template_type`, `record_status`, `created_at`, `updated_at`) VALUES (uuid(), 'V1_MIGRATION_FAILED', '{\"variables\": [{\"key\": \"slug\", \"valueExpr\": \"organisation.slug\"}, {\"key\": \"senderId\", \"valueExpr\": \"user.id\"}, {\"key\": \"userId\", \"valueExpr\": \"userId\"}, {\"key\": \"name\", \"valueExpr\": \"user.name\"}, {\"key\": \"accountId\", \"valueExpr\": \"account.id\"}, {\"key\": \"accountName\", \"valueExpr\": \"account.name\"}, {\"key\": \"accountAddress\", \"valueExpr\": \"account.accountAddress\"}, {\"key\": \"networkShortName\", \"valueExpr\": \"network.networkShortName\"}, {\"key\": \"organisationId\", \"valueExpr\": \"organisation.id\"}, {\"key\": \"renderType\", \"valueExpr\": \"\'BELL\'\"}, {\"key\": \"event\", \"valueExpr\": \"\'DATA_MIGRATION_FAILED\'\"}, {\"key\": \"description\", \"valueExpr\": \"\'V1 migration failed\'\"}, {\"key\": \"title\", \"valueExpr\": \"\'Migration Failed\'\"}, {\"key\": \"actionName\", \"valueExpr\": \"\'MIGRATION_FAILED\'\"}]}', '{}', '1', 'slack', 'TEXT', '1', '2022-09-26 10:59:01', '2022-09-26 10:59:01');
INSERT INTO `notification_config` (`id`, `name`, `config`, `action_config`, `rule`, `notification_type`, `template`, `template_type`, `record_status`, `created_at`, `updated_at`) VALUES (uuid(), 'V1_MIGRATION_COMPLETED', '{\"variables\": [{\"key\": \"slug\", \"valueExpr\": \"organisation.slug\"}, {\"key\": \"senderId\", \"valueExpr\": \"user.id\"}, {\"key\": \"userId\", \"valueExpr\": \"userId\"}, {\"key\": \"name\", \"valueExpr\": \"user.name\"}, {\"key\": \"accountName\", \"valueExpr\": \"account.name\"}, {\"key\": \"accountAddress\", \"valueExpr\": \"account.accountAddress\"}, {\"key\": \"networkShortName\", \"valueExpr\": \"network.networkShortName\"}, {\"key\": \"organisationId\", \"valueExpr\": \"organisation.id\"}, {\"key\": \"renderType\", \"valueExpr\": \"\'BELL\'\"}, {\"key\": \"title\", \"valueExpr\": \"\'Migration Completed\'\"}, {\"key\": \"actionName\", \"valueExpr\": \"\'MIGRATION_COMPLETE\'\"}]}', '{}', '1', 'push', 'Your data migration from Coinshift V1 is completed', 'TEXT', '1', '2022-09-26 10:59:01', '2022-09-26 10:59:01');
