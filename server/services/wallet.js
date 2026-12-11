import { all, get, run, tx } from '../db.js';
import { HttpError } from '../security.js';

/**
 * Double-entry style wallet ledger. Balances are always derived from the ledger
 * (never stored separately) so a rejected payout or a released commission can be
 * audited line by line. Buckets: available | pending | held | paid.
 */
export function ensureWallet(userId, currency = 'BDT') {
  let wallet = get('SELECT * FROM wallet_accounts WHERE user_id=? AND currency=?', userId, currency);
  if (!wallet) {
    run('INSERT OR IGNORE INTO wallet_accounts(user_id,currency) VALUES(?,?)', userId, currency);
    wallet = get('SELECT * FROM wallet_accounts WHERE user_id=? AND currency=?', userId, currency);
  }
  return wallet;
}

export function post(userId, { entryType, bucket = 'available', amount, referenceType = null, referenceId = null, description = '', actorId = null }) {
  const wallet = ensureWallet(userId);
  const value = Math.round(Number(amount) || 0);
  if (!value) return null;
  run(
    `INSERT INTO wallet_ledger(wallet_account_id, entry_type, bucket, amount, reference_type, reference_id, description, actor_id)
     VALUES(?,?,?,?,?,?,?,?)`,
    wallet.id,
    entryType,
    bucket,
    value,
    referenceType,
    referenceId,
    description,
    actorId
  );
  return value;
}

export function balances(userId) {
  const wallet = ensureWallet(userId);
  const sums = all(
    `SELECT bucket, COALESCE(SUM(amount),0) AS total FROM wallet_ledger
      WHERE wallet_account_id=? GROUP BY bucket`,
    wallet.id
  );
  const map = Object.fromEntries(sums.map((row) => [row.bucket, row.total]));
  return {
    currency: wallet.currency,
    available: map.available || 0,
    pending: map.pending || 0,
    held: map.held || 0,
    paid: map.paid || 0,
  };
}

export function ledger(userId, { limit = 30, offset = 0 } = {}) {
  const wallet = ensureWallet(userId);
  return all(
    `SELECT id, entry_type, bucket, amount, reference_type, reference_id, description, created_at
       FROM wallet_ledger WHERE wallet_account_id=? ORDER BY id DESC LIMIT ? OFFSET ?`,
    wallet.id,
    limit,
    offset
  );
}

/**
 * CPA commission sits in the pending bucket until the campaign's validation
 * window has elapsed, then moves to available. Runs lazily on wallet reads so no
 * external scheduler is required.
 */
export function releaseMatured(userId) {
  const rows = all(
    `SELECT l.id, l.commission, l.promoter_id
       FROM campaign_leads l JOIN campaigns c ON c.id = l.campaign_id
      WHERE l.promoter_id = ? AND l.status='approved' AND l.commission > 0
        AND datetime(l.created_at) <= datetime('now', '-' || c.validation_days || ' days')
        AND NOT EXISTS (
          SELECT 1 FROM wallet_ledger w
           WHERE w.reference_type='campaign_lead_release' AND w.reference_id = l.id
        )`,
    userId
  );
  if (!rows.length) return 0;
  return tx(() => {
    for (const lead of rows) {
      post(userId, {
        entryType: 'cpa_release_out',
        bucket: 'pending',
        amount: -lead.commission,
        referenceType: 'campaign_lead_release',
        referenceId: lead.id,
        description: 'CPA commission released after validation window',
      });
      post(userId, {
        entryType: 'cpa_release_in',
        bucket: 'available',
        amount: lead.commission,
        referenceType: 'campaign_lead_release',
        referenceId: lead.id,
        description: 'CPA commission available for withdrawal',
      });
    }
    return rows.length;
  });
}

export function requestWithdrawal(userId, { amount, method, payoutDetails }) {
  const value = Math.round(Number(amount) || 0);
  const minimum = get("SELECT setting_value FROM site_settings WHERE setting_key='commerce'");
  const minWithdrawal = minimum ? JSON.parse(minimum.setting_value).min_withdrawal || 500 : 500;
  const minimumMinor = Math.round(minWithdrawal * 100);
  if (value <= 0) throw new HttpError(400, 'invalid_amount');
  if (value < minimumMinor) throw new HttpError(400, 'below_minimum', { minimum: minimumMinor });
  const { available } = balances(userId);
  if (value > available) throw new HttpError(400, 'insufficient_balance', { available });
  return tx(() => {
    const rowid = run(
      `INSERT INTO withdrawals(user_id, amount, method, payout_details, status) VALUES(?,?,?,?,'pending')`,
      userId,
      value,
      method,
      JSON.stringify(payoutDetails || {})
    ).lastInsertRowid;
    const withdrawal = get('SELECT * FROM withdrawals WHERE rowid=?', rowid);
    const id = withdrawal.id;
    post(userId, {
      entryType: 'withdrawal_hold',
      bucket: 'available',
      amount: -value,
      referenceType: 'withdrawal',
      referenceId: String(id),
      description: 'Withdrawal requested',
    });
    post(userId, {
      entryType: 'withdrawal_hold',
      bucket: 'held',
      amount: value,
      referenceType: 'withdrawal',
      referenceId: String(id),
      description: 'Withdrawal awaiting finance review',
    });
    return withdrawal;
  });
}

export function settleWithdrawal(withdrawal, status, { actorId, reference = null, note = null } = {}) {
  return tx(() => {
    if (status === 'paid') {
      post(withdrawal.user_id, {
        entryType: 'withdrawal_paid',
        bucket: 'held',
        amount: -withdrawal.amount,
        referenceType: 'withdrawal',
        referenceId: String(withdrawal.id),
        description: 'Withdrawal paid',
        actorId,
      });
      post(withdrawal.user_id, {
        entryType: 'withdrawal_paid',
        bucket: 'paid',
        amount: withdrawal.amount,
        referenceType: 'withdrawal',
        referenceId: String(withdrawal.id),
        description: 'Withdrawal paid',
        actorId,
      });
    } else {
      post(withdrawal.user_id, {
        entryType: 'withdrawal_rejected',
        bucket: 'held',
        amount: -withdrawal.amount,
        referenceType: 'withdrawal',
        referenceId: String(withdrawal.id),
        description: 'Withdrawal rejected',
        actorId,
      });
      post(withdrawal.user_id, {
        entryType: 'withdrawal_rejected',
        bucket: 'available',
        amount: withdrawal.amount,
        referenceType: 'withdrawal',
        referenceId: String(withdrawal.id),
        description: 'Withdrawal rejected, funds returned',
        actorId,
      });
    }
    run(
      `UPDATE withdrawals SET status=?, reference=COALESCE(?, reference), admin_note=COALESCE(?, admin_note),
        reviewed_by=?, reviewed_at=datetime('now') WHERE id=?`,
      status,
      reference,
      note,
      actorId,
      withdrawal.id
    );
    return get('SELECT * FROM withdrawals WHERE id=?', withdrawal.id);
  });
}
