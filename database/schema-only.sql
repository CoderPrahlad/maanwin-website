-- Empty database snapshot. Use separately from database.sql. No user records or seed data.
SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS=0;
CREATE TABLE `admins` (
  `id` int(10) UNSIGNED NOT NULL,
  `name` varchar(100) NOT NULL,
  `email` varchar(190) NOT NULL,
  `password_hash` varchar(255) NOT NULL,
  `role_id` int(10) UNSIGNED NOT NULL,
  `status` enum('active','disabled') NOT NULL DEFAULT 'active',
  `totp_secret_enc` text DEFAULT NULL,
  `last_login_at` datetime DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `session_version` int(10) UNSIGNED NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `admin_permissions` (
  `id` int(10) UNSIGNED NOT NULL,
  `role_id` int(10) UNSIGNED NOT NULL,
  `permission` varchar(80) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `admin_profiles` (
  `admin_id` int(10) UNSIGNED NOT NULL,
  `mobile` varchar(16) DEFAULT NULL,
  `photo` mediumtext DEFAULT NULL,
  `deleted_at` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `admin_roles` (
  `id` int(10) UNSIGNED NOT NULL,
  `name` varchar(50) NOT NULL,
  `label` varchar(100) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `admin_sessions` (
  `id` char(36) NOT NULL,
  `admin_id` int(10) UNSIGNED NOT NULL,
  `version` int(10) UNSIGNED NOT NULL,
  `started_at` datetime DEFAULT current_timestamp(),
  `expires_at` datetime NOT NULL,
  `device` varchar(180) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `admin_test_rounds` (
  `game` varchar(16) NOT NULL,
  `closes` bigint(20) UNSIGNED NOT NULL,
  `preset` varchar(32) DEFAULT NULL,
  `result` varchar(32) DEFAULT NULL,
  `overridden` tinyint(1) DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `admin_website_links` (
  `admin_id` int(10) UNSIGNED NOT NULL,
  `user_id` bigint(20) UNSIGNED NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `admin_website_login_codes` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `code_hash` char(64) NOT NULL,
  `admin_id` int(10) UNSIGNED NOT NULL,
  `user_id` bigint(20) UNSIGNED NOT NULL,
  `expires_at` datetime NOT NULL,
  `used_at` datetime DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `announcements` (
  `id` int(10) UNSIGNED NOT NULL,
  `title` varchar(150) NOT NULL,
  `body` text NOT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `starts_at` datetime DEFAULT NULL,
  `ends_at` datetime DEFAULT NULL,
  `created_by` int(10) UNSIGNED DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `audit_logs` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `actor_type` enum('user','admin','system') NOT NULL,
  `actor_id` bigint(20) UNSIGNED DEFAULT NULL,
  `action` varchar(80) NOT NULL,
  `entity_type` varchar(40) DEFAULT NULL,
  `entity_id` varchar(64) DEFAULT NULL,
  `old_value` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`old_value`)),
  `new_value` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`new_value`)),
  `ip_address` varchar(45) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `aviator_bets` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `bet_key` char(36) NOT NULL,
  `user_id` int(10) UNSIGNED NOT NULL,
  `stake` decimal(12,2) NOT NULL,
  `multiplier` decimal(8,2) DEFAULT NULL,
  `payout` decimal(12,2) DEFAULT NULL,
  `status` enum('active','cashed','cancelled','lost') NOT NULL DEFAULT 'active',
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `settled_at` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `aviator_history` (
  `id` tinyint(3) UNSIGNED NOT NULL,
  `sequence_no` bigint(20) UNSIGNED NOT NULL DEFAULT 0,
  `rounds` mediumtext NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `aviator_rounds` (
  `round_key` char(32) NOT NULL,
  `user_id` int(10) UNSIGNED NOT NULL,
  `server_seed` char(64) NOT NULL,
  `client_seed` varchar(64) DEFAULT NULL,
  `starts_ms` bigint(20) UNSIGNED DEFAULT NULL,
  `commitment` char(64) NOT NULL,
  `result` decimal(5,2) DEFAULT NULL,
  `created` timestamp NULL DEFAULT current_timestamp(),
  `completed` bigint(20) UNSIGNED DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `aviator_seeds` (
  `round_key` char(32) NOT NULL,
  `user_id` int(10) UNSIGNED NOT NULL,
  `server_seed` char(64) NOT NULL,
  `client_seed` varchar(64) DEFAULT NULL,
  `commitment` char(64) NOT NULL,
  `result` decimal(5,2) DEFAULT NULL,
  `created` timestamp NULL DEFAULT current_timestamp(),
  `completed` bigint(20) UNSIGNED DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `aviator_wagers` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `bet_key` char(32) NOT NULL,
  `round_key` char(32) NOT NULL,
  `user_id` int(10) UNSIGNED NOT NULL,
  `stake` decimal(12,2) NOT NULL,
  `target` decimal(5,2) DEFAULT NULL,
  `multiplier` decimal(5,2) DEFAULT NULL,
  `payout` decimal(12,2) DEFAULT NULL,
  `status` enum('active','cashed','cancelled','lost') NOT NULL DEFAULT 'active',
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `settled_at` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `banners` (
  `id` int(10) UNSIGNED NOT NULL,
  `image_url` varchar(255) NOT NULL,
  `link_url` varchar(500) DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `sort_order` int(11) NOT NULL DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `starts_at` datetime DEFAULT NULL,
  `ends_at` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `bonuses` (
  `id` int(10) UNSIGNED NOT NULL,
  `code` varchar(40) NOT NULL,
  `name` varchar(120) NOT NULL,
  `type` enum('welcome','daily','weekly','referral','promo') NOT NULL,
  `amount` decimal(14,2) DEFAULT NULL,
  `percent` decimal(5,2) DEFAULT NULL,
  `max_amount` decimal(14,2) DEFAULT NULL,
  `min_deposit` decimal(14,2) DEFAULT NULL,
  `wagering_multiplier` decimal(5,2) NOT NULL DEFAULT 1.00,
  `eligibility` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`eligibility`)),
  `expiry_days` int(10) UNSIGNED DEFAULT NULL,
  `valid_from` datetime DEFAULT NULL,
  `valid_to` datetime DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `club_invite_codes` (
  `user_id` bigint(20) UNSIGNED NOT NULL,
  `code` varchar(12) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `club_jobs` (
  `name` varchar(64) NOT NULL,
  `status` varchar(16) DEFAULT NULL,
  `last_run` datetime DEFAULT NULL,
  `last_success` datetime DEFAULT NULL,
  `error_code` varchar(64) DEFAULT NULL,
  `failures` int(11) DEFAULT 0,
  `lease_until` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `club_media` (
  `hash` char(64) NOT NULL,
  `image` mediumblob NOT NULL,
  `uploaded_by` int(10) UNSIGNED NOT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `club_viewers` (
  `user_id` bigint(20) UNSIGNED NOT NULL,
  `admin_id` int(10) UNSIGNED NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `coin_requests` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `user_id` bigint(20) UNSIGNED NOT NULL,
  `amount` decimal(14,2) NOT NULL,
  `status` enum('pending','processing','approved','rejected') NOT NULL DEFAULT 'pending',
  `reviewed_by` int(10) UNSIGNED DEFAULT NULL,
  `reviewed_at` datetime DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `demo_picks` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `user_id` bigint(20) UNSIGNED NOT NULL,
  `game` varchar(12) NOT NULL,
  `seconds` int(10) UNSIGNED NOT NULL,
  `closes_at` bigint(20) UNSIGNED NOT NULL,
  `choice` varchar(64) NOT NULL,
  `reward` int(10) UNSIGNED NOT NULL,
  `earned` int(10) UNSIGNED DEFAULT NULL,
  `correct` tinyint(4) DEFAULT NULL,
  `submitted_at` datetime(3) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `demo_rounds` (
  `game` varchar(12) NOT NULL,
  `seconds` int(10) UNSIGNED NOT NULL,
  `closes_at` bigint(20) UNSIGNED NOT NULL,
  `result` varchar(64) DEFAULT NULL,
  `preset_result` varchar(64) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `deposits` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `order_id` varchar(64) NOT NULL,
  `user_id` bigint(20) UNSIGNED NOT NULL,
  `provider_id` int(10) UNSIGNED NOT NULL,
  `amount` decimal(14,2) NOT NULL,
  `status` enum('created','pending','success','failed','rejected','expired') NOT NULL DEFAULT 'created',
  `gateway_txn_id` varchar(100) DEFAULT NULL,
  `idempotency_key` varchar(120) DEFAULT NULL,
  `ledger_txn_id` char(36) DEFAULT NULL,
  `reviewed_by` int(10) UNSIGNED DEFAULT NULL,
  `failure_reason` varchar(255) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ;

CREATE TABLE `deposit_wheel_spins` (
  `user_id` bigint(20) UNSIGNED NOT NULL,
  `spin_day` date NOT NULL,
  `ordinal` int(10) UNSIGNED NOT NULL,
  `amount` int(10) UNSIGNED NOT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `games` (
  `id` int(10) UNSIGNED NOT NULL,
  `provider_id` int(10) UNSIGNED NOT NULL,
  `category_id` int(10) UNSIGNED NOT NULL,
  `code` varchar(80) NOT NULL,
  `title` varchar(120) NOT NULL,
  `image_url` varchar(255) DEFAULT NULL,
  `launch_url` varchar(500) DEFAULT NULL,
  `status` enum('active','disabled','maintenance') NOT NULL DEFAULT 'active',
  `is_popular` tinyint(1) NOT NULL DEFAULT 0,
  `sort_order` int(11) NOT NULL DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `is_new` tinyint(4) DEFAULT 0,
  `featured` tinyint(4) DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `game_categories` (
  `id` int(10) UNSIGNED NOT NULL,
  `code` varchar(40) NOT NULL,
  `name` varchar(80) NOT NULL,
  `sort_order` int(11) NOT NULL DEFAULT 0,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `image_url` varchar(255) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `game_credit_transactions` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `user_id` bigint(20) UNSIGNED NOT NULL,
  `amount` bigint(20) UNSIGNED NOT NULL,
  `transaction_type` enum('credit','debit') NOT NULL,
  `reference` varchar(100) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_uca1400_ai_ci;

CREATE TABLE `game_credit_wallets` (
  `user_id` bigint(20) UNSIGNED NOT NULL,
  `balance` bigint(20) UNSIGNED NOT NULL DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_uca1400_ai_ci;

CREATE TABLE `game_providers` (
  `id` int(10) UNSIGNED NOT NULL,
  `code` varchar(40) NOT NULL,
  `name` varchar(100) NOT NULL,
  `mode` enum('sandbox','live') NOT NULL DEFAULT 'sandbox',
  `status` enum('active','inactive','maintenance') NOT NULL DEFAULT 'inactive',
  `api_base_url` varchar(255) DEFAULT NULL,
  `credentials_enc` text DEFAULT NULL,
  `config` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`config`)),
  `last_health_at` datetime DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `game_sessions` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `user_id` bigint(20) UNSIGNED NOT NULL,
  `game_id` int(10) UNSIGNED NOT NULL,
  `provider_session_id` varchar(120) DEFAULT NULL,
  `token_hash` char(64) DEFAULT NULL,
  `status` enum('active','ended','expired') NOT NULL DEFAULT 'active',
  `ip_address` varchar(45) DEFAULT NULL,
  `started_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `ended_at` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `game_transactions` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `provider_id` int(10) UNSIGNED NOT NULL,
  `provider_txn_id` varchar(120) NOT NULL,
  `user_id` bigint(20) UNSIGNED NOT NULL,
  `game_id` int(10) UNSIGNED DEFAULT NULL,
  `session_id` bigint(20) UNSIGNED DEFAULT NULL,
  `round_id` varchar(120) DEFAULT NULL,
  `type` enum('bet','win','refund','rollback') NOT NULL,
  `amount` decimal(14,2) NOT NULL,
  `status` enum('pending','settled','failed','reversed') NOT NULL DEFAULT 'pending',
  `ledger_txn_id` char(36) DEFAULT NULL,
  `raw_payload` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`raw_payload`)),
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ;

CREATE TABLE `invite_wheels` (
  `user_id` bigint(20) UNSIGNED NOT NULL,
  `progress` longtext NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `login_history` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `user_id` bigint(20) UNSIGNED DEFAULT NULL,
  `mobile` varchar(15) DEFAULT NULL,
  `success` tinyint(1) NOT NULL,
  `reason` varchar(100) DEFAULT NULL,
  `ip_address` varchar(45) DEFAULT NULL,
  `user_agent` varchar(255) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `lottery_overrides` (
  `id` int(11) NOT NULL,
  `game` varchar(32) NOT NULL,
  `seconds` int(11) NOT NULL,
  `closes_at` varchar(64) NOT NULL,
  `result_json` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`result_json`)),
  `created_at` timestamp NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `manual_payment_requests` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `user_id` bigint(20) NOT NULL,
  `amount` decimal(12,2) NOT NULL,
  `utr` varchar(64) NOT NULL,
  `status` enum('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  `reviewed_by` bigint(20) DEFAULT NULL,
  `reviewed_at` datetime DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `manual_payment_settings` (
  `id` tinyint(3) UNSIGNED NOT NULL,
  `upi_id` varchar(150) DEFAULT NULL,
  `upi_name` varchar(150) DEFAULT NULL,
  `bank_name` varchar(150) DEFAULT NULL,
  `account_holder` varchar(150) DEFAULT NULL,
  `account_number` varchar(50) DEFAULT NULL,
  `ifsc_code` varchar(20) DEFAULT NULL,
  `is_enabled` tinyint(1) NOT NULL DEFAULT 0,
  `updated_by` int(10) UNSIGNED DEFAULT NULL,
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `manual_withdrawal_confirmations` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `withdrawal_request_id` bigint(20) UNSIGNED NOT NULL,
  `user_id` bigint(20) UNSIGNED NOT NULL,
  `amount` decimal(14,2) NOT NULL,
  `payment_reference` varchar(100) NOT NULL,
  `confirmed_by` int(10) UNSIGNED NOT NULL,
  `confirmed_at` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_uca1400_ai_ci;

CREATE TABLE `notifications` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `user_id` bigint(20) UNSIGNED DEFAULT NULL,
  `type` varchar(40) NOT NULL DEFAULT 'info',
  `title` varchar(150) NOT NULL,
  `body` text DEFAULT NULL,
  `read_at` datetime DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `payment_callbacks` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `provider_id` int(10) UNSIGNED NOT NULL,
  `event_id` varchar(120) NOT NULL,
  `payload` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`payload`)),
  `signature_valid` tinyint(1) NOT NULL DEFAULT 0,
  `processed` tinyint(1) NOT NULL DEFAULT 0,
  `process_result` varchar(255) DEFAULT NULL,
  `ip_address` varchar(45) DEFAULT NULL,
  `received_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `payment_providers` (
  `id` int(10) UNSIGNED NOT NULL,
  `code` varchar(40) NOT NULL,
  `name` varchar(100) NOT NULL,
  `mode` enum('sandbox','live') NOT NULL DEFAULT 'sandbox',
  `status` enum('active','inactive') NOT NULL DEFAULT 'inactive',
  `credentials_enc` text DEFAULT NULL,
  `webhook_secret_enc` text DEFAULT NULL,
  `config` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`config`)),
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `referrals` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `referrer_id` bigint(20) UNSIGNED NOT NULL,
  `referred_id` bigint(20) UNSIGNED NOT NULL,
  `status` enum('pending','qualified','rewarded','rejected') NOT NULL DEFAULT 'pending',
  `reward_amount` decimal(14,2) NOT NULL DEFAULT 0.00,
  `rewarded_at` datetime DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ;

CREATE TABLE `responsible_gaming_limits` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `user_id` bigint(20) UNSIGNED NOT NULL,
  `daily_deposit_limit` decimal(14,2) DEFAULT NULL,
  `weekly_deposit_limit` decimal(14,2) DEFAULT NULL,
  `monthly_deposit_limit` decimal(14,2) DEFAULT NULL,
  `daily_loss_limit` decimal(14,2) DEFAULT NULL,
  `session_minutes_limit` int(10) UNSIGNED DEFAULT NULL,
  `self_excluded_until` datetime DEFAULT NULL,
  `closed_at` datetime DEFAULT NULL,
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `site_settings` (
  `setting_key` varchar(80) NOT NULL,
  `setting_value` text DEFAULT NULL,
  `is_sensitive` tinyint(1) NOT NULL DEFAULT 0,
  `updated_by` int(10) UNSIGNED DEFAULT NULL,
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `support_chats` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `user_id` bigint(20) NOT NULL,
  `status` enum('open','closed') NOT NULL DEFAULT 'open',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_uca1400_ai_ci;

CREATE TABLE `support_chat_messages` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `chat_id` bigint(20) UNSIGNED NOT NULL,
  `sender_type` enum('user','admin') NOT NULL,
  `sender_id` bigint(20) NOT NULL,
  `message` text NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_uca1400_ai_ci;

CREATE TABLE `support_settings` (
  `setting_key` varchar(100) NOT NULL,
  `setting_value` text DEFAULT NULL,
  `updated_by` bigint(20) DEFAULT NULL,
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_uca1400_ai_ci;

CREATE TABLE `trc20_receipts` (
  `request_id` bigint(20) UNSIGNED NOT NULL,
  `quantity` decimal(10,2) NOT NULL,
  `address` char(34) NOT NULL,
  `screenshot` mediumblob NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `users` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `public_id` char(10) NOT NULL,
  `mobile` varchar(15) NOT NULL,
  `country_code` varchar(5) NOT NULL DEFAULT '+91',
  `password_hash` varchar(255) NOT NULL,
  `nickname` varchar(50) DEFAULT NULL,
  `avatar_url` varchar(255) DEFAULT NULL,
  `referral_code` varchar(12) NOT NULL,
  `referred_by` bigint(20) UNSIGNED DEFAULT NULL,
  `date_of_birth` date DEFAULT NULL,
  `status` enum('active','blocked','self_excluded','closed') NOT NULL DEFAULT 'active',
  `block_reason` varchar(255) DEFAULT NULL,
  `mobile_verified_at` datetime DEFAULT NULL,
  `last_login_at` datetime DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `user_bonuses` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `user_id` bigint(20) UNSIGNED NOT NULL,
  `bonus_id` int(10) UNSIGNED NOT NULL,
  `claim_key` varchar(60) NOT NULL,
  `amount` decimal(14,2) NOT NULL,
  `status` enum('active','completed','expired','cancelled') NOT NULL DEFAULT 'active',
  `wagering_required` decimal(14,2) NOT NULL DEFAULT 0.00,
  `wagering_done` decimal(14,2) NOT NULL DEFAULT 0.00,
  `ledger_txn_id` char(36) DEFAULT NULL,
  `expires_at` datetime DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `user_feedback` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `user_id` bigint(20) UNSIGNED NOT NULL,
  `category` varchar(50) NOT NULL DEFAULT 'general',
  `subject` varchar(200) NOT NULL,
  `message` text NOT NULL,
  `rating` tinyint(3) UNSIGNED DEFAULT NULL,
  `status` enum('pending','reviewed','resolved') NOT NULL DEFAULT 'pending',
  `admin_reply` text DEFAULT NULL,
  `replied_by` bigint(20) UNSIGNED DEFAULT NULL,
  `replied_at` datetime DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `user_kyc` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `user_id` bigint(20) UNSIGNED NOT NULL,
  `status` enum('not_submitted','pending','verified','rejected') NOT NULL DEFAULT 'not_submitted',
  `full_name` varchar(120) DEFAULT NULL,
  `date_of_birth` date DEFAULT NULL,
  `age_verified` tinyint(1) NOT NULL DEFAULT 0,
  `doc_type` varchar(30) DEFAULT NULL,
  `doc_last4` varchar(4) DEFAULT NULL,
  `doc_file_ref` varchar(255) DEFAULT NULL,
  `reject_reason` varchar(255) DEFAULT NULL,
  `reviewed_by` int(10) UNSIGNED DEFAULT NULL,
  `reviewed_at` datetime DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `user_sessions` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `user_id` bigint(20) UNSIGNED NOT NULL,
  `token_hash` char(64) NOT NULL,
  `device_name` varchar(120) DEFAULT NULL,
  `ip_address` varchar(45) DEFAULT NULL,
  `user_agent` varchar(255) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `last_seen_at` datetime DEFAULT NULL,
  `expires_at` datetime NOT NULL,
  `revoked_at` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `wallets` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `user_id` bigint(20) UNSIGNED NOT NULL,
  `balance` decimal(14,2) NOT NULL DEFAULT 0.00,
  `bonus_balance` decimal(14,2) NOT NULL DEFAULT 0.00,
  `version` int(10) UNSIGNED NOT NULL DEFAULT 0,
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ;

CREATE TABLE `wallet_ledger` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `txn_id` char(36) NOT NULL,
  `idempotency_key` varchar(120) NOT NULL,
  `wallet_id` bigint(20) UNSIGNED NOT NULL,
  `user_id` bigint(20) UNSIGNED NOT NULL,
  `bucket` enum('main','bonus') NOT NULL DEFAULT 'main',
  `direction` enum('credit','debit') NOT NULL,
  `type` enum('deposit','withdrawal','withdrawal_refund','bet','win','refund','bonus','referral','adjustment') NOT NULL,
  `amount` decimal(14,2) NOT NULL,
  `balance_after` decimal(14,2) NOT NULL,
  `ref_type` varchar(30) DEFAULT NULL,
  `ref_id` varchar(64) DEFAULT NULL,
  `note` varchar(255) DEFAULT NULL,
  `admin_id` int(10) UNSIGNED DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ;

CREATE TABLE `wingo_bets` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `user_id` bigint(20) UNSIGNED NOT NULL,
  `period_id` bigint(20) UNSIGNED NOT NULL,
  `selection_type` enum('color','number','size') NOT NULL,
  `selection` varchar(10) NOT NULL,
  `amount` decimal(14,2) NOT NULL,
  `multiplier` decimal(6,2) DEFAULT NULL,
  `status` enum('pending','won','lost','refunded') NOT NULL DEFAULT 'pending',
  `payout` decimal(14,2) NOT NULL DEFAULT 0.00,
  `bet_ledger_txn_id` char(36) DEFAULT NULL,
  `payout_ledger_txn_id` char(36) DEFAULT NULL,
  `idempotency_key` varchar(120) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ;

CREATE TABLE `wingo_periods` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `period_id` varchar(24) NOT NULL,
  `game_type` enum('30s','1m','3m','5m') NOT NULL,
  `starts_at` datetime NOT NULL,
  `ends_at` datetime NOT NULL,
  `status` enum('open','locked','settled','void') NOT NULL DEFAULT 'open',
  `server_seed_hash` char(64) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `wingo_results` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `period_id` bigint(20) UNSIGNED NOT NULL,
  `number` tinyint(3) UNSIGNED NOT NULL,
  `color` varchar(20) NOT NULL,
  `size` enum('big','small') NOT NULL,
  `server_seed` char(64) NOT NULL,
  `result_hash` char(64) NOT NULL,
  `settled_at` timestamp NOT NULL DEFAULT current_timestamp()
) ;

CREATE TABLE `withdrawals` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `request_id` varchar(64) NOT NULL,
  `user_id` bigint(20) UNSIGNED NOT NULL,
  `provider_id` int(10) UNSIGNED DEFAULT NULL,
  `amount` decimal(14,2) NOT NULL,
  `status` enum('pending','approved','processing','paid','rejected','failed','cancelled') NOT NULL DEFAULT 'pending',
  `payout_method` varchar(20) DEFAULT NULL,
  `payout_account_masked` varchar(40) DEFAULT NULL,
  `payout_details_enc` text DEFAULT NULL,
  `gateway_txn_id` varchar(100) DEFAULT NULL,
  `idempotency_key` varchar(120) DEFAULT NULL,
  `hold_ledger_txn_id` char(36) DEFAULT NULL,
  `reviewed_by` int(10) UNSIGNED DEFAULT NULL,
  `reviewed_at` datetime DEFAULT NULL,
  `reject_reason` varchar(255) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ;

CREATE TABLE `withdrawal_requests` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `user_id` bigint(20) UNSIGNED NOT NULL,
  `amount` decimal(12,2) NOT NULL,
  `method` varchar(16) NOT NULL,
  `upi_id` varchar(128) DEFAULT NULL,
  `account_number` varchar(32) DEFAULT NULL,
  `ifsc_code` varchar(16) DEFAULT NULL,
  `account_holder` varchar(100) DEFAULT NULL,
  `status` varchar(20) NOT NULL DEFAULT 'pending',
  `admin_note` varchar(255) DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `reviewed_at` datetime DEFAULT NULL,
  `trc20_address` char(34) CHARACTER SET ascii COLLATE ascii_bin DEFAULT NULL,
  `usdt_amount` decimal(12,6) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `admins`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `email` (`email`),
  ADD KEY `idx_admin_role` (`role_id`);

ALTER TABLE `admin_permissions`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_role_perm` (`role_id`,`permission`);

ALTER TABLE `admin_profiles`
  ADD PRIMARY KEY (`admin_id`);

ALTER TABLE `admin_roles`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `name` (`name`);

ALTER TABLE `admin_sessions`
  ADD PRIMARY KEY (`id`),
  ADD KEY `admin_id` (`admin_id`,`expires_at`);

ALTER TABLE `admin_test_rounds`
  ADD PRIMARY KEY (`game`,`closes`);

ALTER TABLE `admin_website_links`
  ADD PRIMARY KEY (`admin_id`),
  ADD UNIQUE KEY `uq_admin_website_user` (`user_id`);

ALTER TABLE `admin_website_login_codes`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_admin_website_code` (`code_hash`),
  ADD KEY `idx_admin_website_expiry` (`expires_at`),
  ADD KEY `fk_admin_website_code_admin` (`admin_id`),
  ADD KEY `fk_admin_website_code_user` (`user_id`);

ALTER TABLE `announcements`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fk_ann_admin` (`created_by`);

ALTER TABLE `audit_logs`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_audit_actor` (`actor_type`,`actor_id`,`created_at`),
  ADD KEY `idx_audit_entity` (`entity_type`,`entity_id`),
  ADD KEY `idx_audit_action` (`action`,`created_at`);

ALTER TABLE `aviator_bets`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `bet_key` (`bet_key`),
  ADD KEY `idx_aviator_user_status` (`user_id`,`status`),
  ADD KEY `idx_aviator_created` (`created_at`);

ALTER TABLE `aviator_history`
  ADD PRIMARY KEY (`id`);

ALTER TABLE `aviator_rounds`
  ADD PRIMARY KEY (`round_key`),
  ADD KEY `user_id` (`user_id`,`completed`),
  ADD KEY `created` (`created`);

ALTER TABLE `aviator_seeds`
  ADD PRIMARY KEY (`round_key`),
  ADD KEY `user_id` (`user_id`,`completed`),
  ADD KEY `created` (`created`);

ALTER TABLE `aviator_wagers`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `bet_key` (`bet_key`),
  ADD KEY `round_key` (`round_key`,`status`),
  ADD KEY `user_id` (`user_id`,`id`),
  ADD KEY `status` (`status`,`round_key`);

ALTER TABLE `banners`
  ADD PRIMARY KEY (`id`);

ALTER TABLE `bonuses`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `code` (`code`);

ALTER TABLE `club_invite_codes`
  ADD PRIMARY KEY (`user_id`),
  ADD UNIQUE KEY `code` (`code`);

ALTER TABLE `club_jobs`
  ADD PRIMARY KEY (`name`);

ALTER TABLE `club_media`
  ADD PRIMARY KEY (`hash`);

ALTER TABLE `club_viewers`
  ADD PRIMARY KEY (`user_id`),
  ADD UNIQUE KEY `admin_id` (`admin_id`);

ALTER TABLE `coin_requests`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_coinreq_user` (`user_id`,`id`),
  ADD KEY `idx_coinreq_status` (`status`,`id`);

ALTER TABLE `demo_picks`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `unique_choice` (`user_id`,`game`,`seconds`,`closes_at`,`choice`),
  ADD KEY `pending` (`earned`,`closes_at`),
  ADD KEY `recent` (`game`,`id`),
  ADD KEY `round_entries` (`game`,`seconds`,`closes_at`,`id`);

ALTER TABLE `demo_rounds`
  ADD PRIMARY KEY (`game`,`seconds`,`closes_at`),
  ADD KEY `due` (`result`,`closes_at`);

ALTER TABLE `deposits`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `order_id` (`order_id`),
  ADD UNIQUE KEY `idempotency_key` (`idempotency_key`),
  ADD UNIQUE KEY `uq_dep_gateway` (`provider_id`,`gateway_txn_id`),
  ADD KEY `idx_dep_user` (`user_id`,`created_at`),
  ADD KEY `idx_dep_status` (`status`,`created_at`),
  ADD KEY `fk_dep_admin` (`reviewed_by`);

ALTER TABLE `deposit_wheel_spins`
  ADD PRIMARY KEY (`user_id`,`spin_day`,`ordinal`);

ALTER TABLE `games`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_game_provider_code` (`provider_id`,`code`),
  ADD KEY `idx_games_cat` (`category_id`,`status`,`sort_order`);

ALTER TABLE `game_categories`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `code` (`code`);

ALTER TABLE `game_credit_transactions`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_game_credit_user_reference` (`user_id`,`reference`),
  ADD KEY `idx_game_credit_history` (`user_id`,`created_at`);

ALTER TABLE `game_credit_wallets`
  ADD PRIMARY KEY (`user_id`);

ALTER TABLE `game_providers`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `code` (`code`);

ALTER TABLE `game_sessions`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `token_hash` (`token_hash`),
  ADD KEY `idx_gs_user` (`user_id`,`started_at`),
  ADD KEY `fk_gs_game` (`game_id`);

ALTER TABLE `game_transactions`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_gt_provider_txn` (`provider_id`,`provider_txn_id`),
  ADD KEY `idx_gt_user` (`user_id`,`created_at`),
  ADD KEY `idx_gt_round` (`provider_id`,`round_id`),
  ADD KEY `fk_gt_game` (`game_id`),
  ADD KEY `fk_gt_session` (`session_id`);

ALTER TABLE `invite_wheels`
  ADD PRIMARY KEY (`user_id`);

ALTER TABLE `login_history`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_login_user` (`user_id`,`created_at`);

ALTER TABLE `lottery_overrides`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uniq_game_round` (`game`,`seconds`,`closes_at`);

ALTER TABLE `manual_payment_requests`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `unique_payment_utr` (`utr`),
  ADD KEY `idx_payment_user` (`user_id`),
  ADD KEY `idx_payment_status` (`status`);

ALTER TABLE `manual_payment_settings`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fk_manual_payment_admin` (`updated_by`);

ALTER TABLE `manual_withdrawal_confirmations`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_withdrawal_request` (`withdrawal_request_id`),
  ADD UNIQUE KEY `uq_payment_reference` (`payment_reference`);

ALTER TABLE `notifications`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_notif_user` (`user_id`,`read_at`,`created_at`);

ALTER TABLE `payment_callbacks`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_cb_event` (`provider_id`,`event_id`);

ALTER TABLE `payment_providers`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `code` (`code`);

ALTER TABLE `referrals`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `referred_id` (`referred_id`),
  ADD KEY `idx_ref_referrer` (`referrer_id`,`status`);

ALTER TABLE `responsible_gaming_limits`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `user_id` (`user_id`);

ALTER TABLE `site_settings`
  ADD PRIMARY KEY (`setting_key`),
  ADD KEY `fk_set_admin` (`updated_by`);

ALTER TABLE `support_chats`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_support_chat_user` (`user_id`),
  ADD KEY `idx_support_chat_status` (`status`),
  ADD KEY `idx_support_chat_updated` (`updated_at`);

ALTER TABLE `support_chat_messages`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_support_message_chat` (`chat_id`,`id`);

ALTER TABLE `support_settings`
  ADD PRIMARY KEY (`setting_key`);

ALTER TABLE `trc20_receipts`
  ADD PRIMARY KEY (`request_id`);

ALTER TABLE `users`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `public_id` (`public_id`),
  ADD UNIQUE KEY `mobile` (`mobile`),
  ADD UNIQUE KEY `referral_code` (`referral_code`),
  ADD KEY `idx_users_status` (`status`),
  ADD KEY `idx_users_created` (`created_at`),
  ADD KEY `idx_users_referred_by` (`referred_by`);

ALTER TABLE `user_bonuses`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_ub_claim` (`user_id`,`claim_key`),
  ADD KEY `idx_ub_status` (`status`,`expires_at`),
  ADD KEY `fk_ub_bonus` (`bonus_id`);

ALTER TABLE `user_feedback`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_feedback_user` (`user_id`),
  ADD KEY `idx_feedback_status` (`status`),
  ADD KEY `idx_feedback_created` (`created_at`);

ALTER TABLE `user_kyc`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `user_id` (`user_id`),
  ADD KEY `idx_kyc_status` (`status`),
  ADD KEY `fk_kyc_admin` (`reviewed_by`);

ALTER TABLE `user_sessions`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `token_hash` (`token_hash`),
  ADD KEY `idx_sess_user` (`user_id`,`revoked_at`);

ALTER TABLE `wallets`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `user_id` (`user_id`);

ALTER TABLE `wallet_ledger`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `txn_id` (`txn_id`),
  ADD UNIQUE KEY `idempotency_key` (`idempotency_key`),
  ADD KEY `idx_ledger_user` (`user_id`,`created_at`),
  ADD KEY `idx_ledger_wallet` (`wallet_id`,`id`),
  ADD KEY `idx_ledger_ref` (`ref_type`,`ref_id`),
  ADD KEY `fk_ledger_admin` (`admin_id`);

ALTER TABLE `wingo_bets`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `idempotency_key` (`idempotency_key`),
  ADD KEY `idx_wb_user` (`user_id`,`created_at`),
  ADD KEY `idx_wb_period` (`period_id`,`status`);

ALTER TABLE `wingo_periods`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `period_id` (`period_id`),
  ADD KEY `idx_wp_type_time` (`game_type`,`starts_at`),
  ADD KEY `idx_wp_status` (`status`);

ALTER TABLE `wingo_results`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `period_id` (`period_id`);

ALTER TABLE `withdrawals`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `request_id` (`request_id`),
  ADD UNIQUE KEY `idempotency_key` (`idempotency_key`),
  ADD KEY `idx_wd_user` (`user_id`,`created_at`),
  ADD KEY `idx_wd_status` (`status`,`created_at`),
  ADD KEY `fk_wd_provider` (`provider_id`),
  ADD KEY `fk_wd_admin` (`reviewed_by`);

ALTER TABLE `withdrawal_requests`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_user_id` (`user_id`),
  ADD KEY `idx_status` (`status`);

ALTER TABLE `admins`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT;

ALTER TABLE `admin_permissions`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT;

ALTER TABLE `admin_roles`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT;

ALTER TABLE `admin_website_login_codes`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

ALTER TABLE `announcements`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT;

ALTER TABLE `audit_logs`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

ALTER TABLE `aviator_bets`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

ALTER TABLE `aviator_wagers`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

ALTER TABLE `banners`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT;

ALTER TABLE `bonuses`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT;

ALTER TABLE `coin_requests`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

ALTER TABLE `demo_picks`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

ALTER TABLE `deposits`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

ALTER TABLE `games`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT;

ALTER TABLE `game_categories`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT;

ALTER TABLE `game_credit_transactions`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

ALTER TABLE `game_providers`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT;

ALTER TABLE `game_sessions`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

ALTER TABLE `game_transactions`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

ALTER TABLE `login_history`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

ALTER TABLE `lottery_overrides`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `manual_payment_requests`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

ALTER TABLE `manual_withdrawal_confirmations`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

ALTER TABLE `notifications`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

ALTER TABLE `payment_callbacks`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

ALTER TABLE `payment_providers`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT;

ALTER TABLE `referrals`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

ALTER TABLE `responsible_gaming_limits`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

ALTER TABLE `support_chats`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

ALTER TABLE `support_chat_messages`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

ALTER TABLE `users`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

ALTER TABLE `user_bonuses`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

ALTER TABLE `user_feedback`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

ALTER TABLE `user_kyc`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

ALTER TABLE `user_sessions`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

ALTER TABLE `wallets`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

ALTER TABLE `wallet_ledger`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

ALTER TABLE `wingo_bets`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

ALTER TABLE `wingo_periods`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

ALTER TABLE `wingo_results`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

ALTER TABLE `withdrawals`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

ALTER TABLE `withdrawal_requests`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

ALTER TABLE `admins`
  ADD CONSTRAINT `fk_admin_role` FOREIGN KEY (`role_id`) REFERENCES `admin_roles` (`id`);

ALTER TABLE `admin_permissions`
  ADD CONSTRAINT `fk_perm_role` FOREIGN KEY (`role_id`) REFERENCES `admin_roles` (`id`) ON DELETE CASCADE;

ALTER TABLE `admin_profiles`
  ADD CONSTRAINT `1` FOREIGN KEY (`admin_id`) REFERENCES `admins` (`id`);

ALTER TABLE `admin_sessions`
  ADD CONSTRAINT `1` FOREIGN KEY (`admin_id`) REFERENCES `admins` (`id`);

ALTER TABLE `admin_website_links`
  ADD CONSTRAINT `fk_admin_website_link_admin` FOREIGN KEY (`admin_id`) REFERENCES `admins` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_admin_website_link_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE;

ALTER TABLE `admin_website_login_codes`
  ADD CONSTRAINT `fk_admin_website_code_admin` FOREIGN KEY (`admin_id`) REFERENCES `admins` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_admin_website_code_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE;

ALTER TABLE `announcements`
  ADD CONSTRAINT `fk_ann_admin` FOREIGN KEY (`created_by`) REFERENCES `admins` (`id`) ON DELETE SET NULL;

ALTER TABLE `club_invite_codes`
  ADD CONSTRAINT `1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`);

ALTER TABLE `club_viewers`
  ADD CONSTRAINT `1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`),
  ADD CONSTRAINT `2` FOREIGN KEY (`admin_id`) REFERENCES `admins` (`id`);

ALTER TABLE `coin_requests`
  ADD CONSTRAINT `fk_coinreq_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`);

ALTER TABLE `deposits`
  ADD CONSTRAINT `fk_dep_admin` FOREIGN KEY (`reviewed_by`) REFERENCES `admins` (`id`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_dep_provider` FOREIGN KEY (`provider_id`) REFERENCES `payment_providers` (`id`),
  ADD CONSTRAINT `fk_dep_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`);

ALTER TABLE `games`
  ADD CONSTRAINT `fk_games_category` FOREIGN KEY (`category_id`) REFERENCES `game_categories` (`id`),
  ADD CONSTRAINT `fk_games_provider` FOREIGN KEY (`provider_id`) REFERENCES `game_providers` (`id`);

ALTER TABLE `game_credit_transactions`
  ADD CONSTRAINT `fk_game_credit_transaction_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE;

ALTER TABLE `game_credit_wallets`
  ADD CONSTRAINT `fk_game_credit_wallet_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE;

ALTER TABLE `game_sessions`
  ADD CONSTRAINT `fk_gs_game` FOREIGN KEY (`game_id`) REFERENCES `games` (`id`),
  ADD CONSTRAINT `fk_gs_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`);

ALTER TABLE `game_transactions`
  ADD CONSTRAINT `fk_gt_game` FOREIGN KEY (`game_id`) REFERENCES `games` (`id`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_gt_provider` FOREIGN KEY (`provider_id`) REFERENCES `game_providers` (`id`),
  ADD CONSTRAINT `fk_gt_session` FOREIGN KEY (`session_id`) REFERENCES `game_sessions` (`id`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_gt_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`);

ALTER TABLE `login_history`
  ADD CONSTRAINT `fk_login_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL;

ALTER TABLE `manual_payment_settings`
  ADD CONSTRAINT `fk_manual_payment_admin` FOREIGN KEY (`updated_by`) REFERENCES `admins` (`id`) ON DELETE SET NULL;

ALTER TABLE `notifications`
  ADD CONSTRAINT `fk_notif_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE;

ALTER TABLE `payment_callbacks`
  ADD CONSTRAINT `fk_cb_provider` FOREIGN KEY (`provider_id`) REFERENCES `payment_providers` (`id`);

ALTER TABLE `referrals`
  ADD CONSTRAINT `fk_ref_referred` FOREIGN KEY (`referred_id`) REFERENCES `users` (`id`),
  ADD CONSTRAINT `fk_ref_referrer` FOREIGN KEY (`referrer_id`) REFERENCES `users` (`id`);

ALTER TABLE `responsible_gaming_limits`
  ADD CONSTRAINT `fk_rg_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE;

ALTER TABLE `site_settings`
  ADD CONSTRAINT `fk_set_admin` FOREIGN KEY (`updated_by`) REFERENCES `admins` (`id`) ON DELETE SET NULL;

ALTER TABLE `support_chat_messages`
  ADD CONSTRAINT `fk_support_chat_messages_chat` FOREIGN KEY (`chat_id`) REFERENCES `support_chats` (`id`) ON DELETE CASCADE;

ALTER TABLE `users`
  ADD CONSTRAINT `fk_users_referred_by` FOREIGN KEY (`referred_by`) REFERENCES `users` (`id`) ON DELETE SET NULL;

ALTER TABLE `user_bonuses`
  ADD CONSTRAINT `fk_ub_bonus` FOREIGN KEY (`bonus_id`) REFERENCES `bonuses` (`id`),
  ADD CONSTRAINT `fk_ub_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`);

ALTER TABLE `user_kyc`
  ADD CONSTRAINT `fk_kyc_admin` FOREIGN KEY (`reviewed_by`) REFERENCES `admins` (`id`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_kyc_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE;

ALTER TABLE `user_sessions`
  ADD CONSTRAINT `fk_sess_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE;

ALTER TABLE `wallets`
  ADD CONSTRAINT `fk_wallet_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`);

ALTER TABLE `wallet_ledger`
  ADD CONSTRAINT `fk_ledger_admin` FOREIGN KEY (`admin_id`) REFERENCES `admins` (`id`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_ledger_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`),
  ADD CONSTRAINT `fk_ledger_wallet` FOREIGN KEY (`wallet_id`) REFERENCES `wallets` (`id`);

ALTER TABLE `wingo_bets`
  ADD CONSTRAINT `fk_wb_period` FOREIGN KEY (`period_id`) REFERENCES `wingo_periods` (`id`),
  ADD CONSTRAINT `fk_wb_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`);

ALTER TABLE `wingo_results`
  ADD CONSTRAINT `fk_wr_period` FOREIGN KEY (`period_id`) REFERENCES `wingo_periods` (`id`);

ALTER TABLE `withdrawals`
  ADD CONSTRAINT `fk_wd_admin` FOREIGN KEY (`reviewed_by`) REFERENCES `admins` (`id`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_wd_provider` FOREIGN KEY (`provider_id`) REFERENCES `payment_providers` (`id`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_wd_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`);
SET FOREIGN_KEY_CHECKS=1;
