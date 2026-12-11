import path from 'node:path';
import fs from 'node:fs';

const root = path.resolve(process.cwd());
const dataDir = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(root, 'data');
const uploadDir = process.env.UPLOAD_DIR ? path.resolve(process.env.UPLOAD_DIR) : path.join(root, 'uploads');

for (const dir of [dataDir, uploadDir]) {
  fs.mkdirSync(dir, { recursive: true });
}

export const config = {
  root,
  dataDir,
  uploadDir,
  dbFile: path.join(dataDir, 'skp.db'),
  port: Number(process.env.PORT || 3000),
  host: process.env.HOST || '0.0.0.0',
  publicUrl: (process.env.PUBLIC_SITE_URL || '').replace(/\/$/, ''),
  adminBootstrapSecret: process.env.ADMIN_BOOTSTRAP_SECRET || '',
  sessionDays: Number(process.env.SESSION_DAYS || 14),
  isProduction: process.env.NODE_ENV === 'production',
  integrations: {
    email: Boolean(process.env.EMAIL_PROVIDER_API_KEY),
    sms: Boolean(process.env.SMS_PROVIDER_API_KEY),
    payment: Boolean(process.env.PAYMENT_PROVIDER_SECRET),
  },
  limits: {
    maxUploadBytes: Number(process.env.MAX_UPLOAD_BYTES || 3 * 1024 * 1024),
  },
};
