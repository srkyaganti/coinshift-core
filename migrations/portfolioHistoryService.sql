INSERT INTO
    `notification_config` (
        `id`,
        `name`,
        `config`,
        `action_config`,
        `rule`,
        `notification_type`,
        `template`,
        `template_type`,
        `record_status`,
        `created_at`,
        `updated_at`
    )
VALUES
    (
        uuid(),
        'PORTFOLIO_HISTORY_REPORT_PROCESSING ̰',
        '{\"variables\":[{\"key\":\"slug\",\"valueExpr\":\"organisation.slug\"},{\"key\":\"senderId\",\"valueExpr\":\"user.id\"},{\"key\":\"userId\",\"valueExpr\":\"userId\"},{\"key\":\"name\",\"valueExpr\":\"user.name\"},{\"key\":\"networkShortName\",\"valueExpr\":\"network.networkShortName\"},{\"key\":\"organisationId\",\"valueExpr\":\"organisation.id\"},{\"key\":\"renderType\",\"valueExpr\":\"BELL\"},{\"key\":\"title\",\"valueExpr\":\"Generating New Report\"},{\"key\":\"description\",\"valueExpr\":\"A new report for portfolio history is being processed.\"},{\"key\":\"actionName\",\"valueExpr\":\"PORTFOLIO_HISTORY_REPORT_PROCESSING\"}]}',
        '{\"actionVariables\": [{\"key\": \"reportUrl\", \"isEjs\": true, \"valueExpr\": \"\'/organisations/<%= organisation.slug %>/reports/portfolio-history\'\"}]}',
        '1',
        'push',
        'A new report for portfolio history is being processed.',
        'TEXT',
        '1',
        '2023-04-22 09:52:39',
        '2023-04-22 09:52:39'
    );

INSERT INTO
    `notification_config` (
        `id`,
        `name`,
        `config`,
        `action_config`,
        `rule`,
        `notification_type`,
        `template_type`,
        `record_status`,
        `created_at`,
        `updated_at`
    )
VALUES
    (
        uuid(),
        'PORTFOLIO_HISTORY_REPORT_PROCESSING',
        '{\"variables\":[{\"key\":\"slug\",\"valueExpr\":\"organisation.slug\"},{\"key\":\"senderId\",\"valueExpr\":\"user.id\"},{\"key\":\"userId\",\"valueExpr\":\"userId\"},{\"key\":\"name\",\"valueExpr\":\"user.name\"},{\"key\":\"accountId\",\"valueExpr\":\"account.id\"},{\"key\":\"accountName\",\"valueExpr\":\"account.name\"},{\"key\":\"accountAddress\",\"valueExpr\":\"account.accountAddress\"},{\"key\":\"networkShortName\",\"valueExpr\":\"network.networkShortName\"},{\"key\":\"organisationId\",\"valueExpr\":\"organisation.id\"},{\"key\":\"renderType\",\"valueExpr\":\"BELL\"},{\"key\":\"title\",\"valueExpr\":\"Generating New Report\"},{\"key\":\"description\",\"valueExpr\":\"A new report for portfolio history is being processed.\"},{\"key\":\"actionName\",\"valueExpr\":\"PORTFOLIO_HISTORY_REPORT_PROCESSING\"}]}',
        '{}',
        '1',
        'slack',
        'TEXT',
        '1',
        '2023-04-22 09:52:39',
        '2023-04-22 09:52:39'
    );

INSERT INTO
    `notification_config` (
        `id`,
        `name`,
        `config`,
        `action_config`,
        `rule`,
        `notification_type`,
        `template`,
        `template_type`,
        `record_status`,
        `created_at`,
        `updated_at`
    )
VALUES
    (
        uuid(),
        'PORTFOLIO_HISTORY_REPORT_SUCCESSFUL',
        '{\"variables\":[{\"key\":\"slug\",\"valueExpr\":\"organisation.slug\"},{\"key\":\"senderId\",\"valueExpr\":\"user.id\"},{\"key\":\"userId\",\"valueExpr\":\"userId\"},{\"key\":\"name\",\"valueExpr\":\"user.name\"},{\"key\":\"accountName\",\"valueExpr\":\"account.name\"},{\"key\":\"accountAddress\",\"valueExpr\":\"account.accountAddress\"},{\"key\":\"networkShortName\",\"valueExpr\":\"network.networkShortName\"},{\"key\":\"organisationId\",\"valueExpr\":\"organisation.id\"},{\"key\":\"renderType\",\"valueExpr\":\"BELL\"},{\"key\":\"title\",\"valueExpr\":\"Generating New Report\"},{\"key\":\"actionName\",\"valueExpr\":\"PORTFOLIO_HISTORY_REPORT_PROCESSING\"}]}',
        '{\"actionVariables\": [{\"key\": \"reportUrl\", \"isEjs\": true, \"valueExpr\": \"\'/organisations/<%= organisation.slug %>/reports/portfolio-history\'\"}]}',
        '1',
        'push',
        'A new report for portfolio history is being processed.',
        'TEXT',
        '1',
        '2023-04-22 09:52:39',
        '2023-04-22 09:52:39'
    );

INSERT INTO
    `notification_config` (
        `id`,
        `name`,
        `config`,
        `action_config`,
        `rule`,
        `notification_type`,
        `template_type`,
        `record_status`,
        `created_at`,
        `updated_at`
    )
VALUES
    (
        uuid(),
        'PORTFOLIO_HISTORY_REPORT_SUCCESSFUL',
        '{\"variables\":[{\"key\":\"slug\",\"valueExpr\":\"organisation.slug\"},{\"key\":\"senderId\",\"valueExpr\":\"user.id\"},{\"key\":\"userId\",\"valueExpr\":\"userId\"},{\"key\":\"name\",\"valueExpr\":\"user.name\"},{\"key\":\"accountId\",\"valueExpr\":\"account.id\"},{\"key\":\"accountName\",\"valueExpr\":\"account.name\"},{\"key\":\"accountAddress\",\"valueExpr\":\"account.accountAddress\"},{\"key\":\"networkShortName\",\"valueExpr\":\"network.networkShortName\"},{\"key\":\"organisationId\",\"valueExpr\":\"organisation.id\"},{\"key\":\"renderType\",\"valueExpr\":\"BELL\"},{\"key\":\"title\",\"valueExpr\":\"Generating New Report\"},{\"key\":\"description\",\"valueExpr\":\"A new report for portfolio history is being processed.\"},{\"key\":\"actionName\",\"valueExpr\":\"PORTFOLIO_HISTORY_REPORT_PROCESSING\"}]}',
        '{}',
        '1',
        'slack',
        'TEXT',
        '1',
        '2023-04-22 09:52:39',
        '2023-04-22 09:52:39'
    );