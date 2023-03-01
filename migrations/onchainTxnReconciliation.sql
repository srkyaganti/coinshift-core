ALTER TABLE `transaction` ADD COLUMN `sub_transaction_id` TINYINT NOT NULL DEFAULT 0 AFTER `transaction_hash`;
CREATE UNIQUE INDEX `unique_account_id_transaction_hash_sub_transaction_id` on `transaction` (`account_id`, `transaction_hash`, `sub_transaction_id`);
DROP INDEX `unique_account_id_transaction_hash` ON `transaction`;