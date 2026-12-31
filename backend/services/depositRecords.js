// Read-only projection. An online order must never be reviewed as a manual receipt.
module.exports = `(
      SELECT id,user_id,amount,CONVERT(utr USING utf8mb4) COLLATE utf8mb4_unicode_ci AS utr,
        CAST(status AS CHAR CHARACTER SET utf8mb4) COLLATE utf8mb4_unicode_ci AS status,
        created_at,reviewed_at,NULL AS order_id,reviewed_by
      FROM manual_payment_requests
      UNION ALL
      SELECT d.id,d.user_id,d.amount,CONVERT(d.gateway_txn_id USING utf8mb4) COLLATE utf8mb4_unicode_ci,
        CASE WHEN d.status='success' AND d.ledger_txn_id IS NOT NULL THEN 'approved'
             WHEN d.status IN ('failed','rejected','expired') THEN 'rejected' ELSE 'pending' END,
        d.created_at,IF(d.status IN ('pending','created'),NULL,d.updated_at),d.order_id,d.reviewed_by
      FROM deposits d JOIN payment_providers g ON g.id=d.provider_id WHERE g.code='rynpp'
    )`;
