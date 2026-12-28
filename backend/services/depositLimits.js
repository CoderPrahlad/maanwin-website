const minimumDeposit = 200;
const withdrawalThreshold = 1000;

async function depositGap(db, userId) {
  const [[row]] = await db.query(
    `SELECT COALESCE(SUM(amount), 0) deposited FROM wallet_ledger
     WHERE user_id=? AND bucket='main' AND direction='credit' AND type='deposit'`,
    [userId]
  );
  return Math.max(0, withdrawalThreshold * 100 - Math.round(Number(row.deposited) * 100)) / 100;
}

module.exports = { minimumDeposit, depositGap };
