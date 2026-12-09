import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const envPath = path.join(rootDir, '.env');
const envExamplePath = path.join(rootDir, '.env.example');
const uploadsDir = path.join(rootDir, 'backend', 'uploads');

function randomSecret(bytes = 32) {
  return crypto.randomBytes(bytes).toString('hex');
}

function main() {
  fs.mkdirSync(uploadsDir, { recursive: true });
  if (!fs.existsSync(envExamplePath)) {
    throw new Error('.env.example not found');
  }
  if (fs.existsSync(envPath)) {
    console.log('.env already exists; skipping secret regeneration.');
    return;
  }
  let content = fs.readFileSync(envExamplePath, 'utf8');
  const replacements = {
    change_me_local_dev_access_secret_32chars_min: randomSecret(32),
    change_me_local_dev_refresh_secret_32chars_min: randomSecret(32),
    change_me_local_dev_otp_hmac_secret_32chars: randomSecret(32),
    change_me_local_mock_payment_webhook_secret: randomSecret(24),
    change_me_local_mock_crm_webhook_secret: randomSecret(24),
    change_me_local_crm_redirect_secret: randomSecret(24),
  };
  for (const [placeholder, secret] of Object.entries(replacements)) {
    content = content.replaceAll(placeholder, secret);
  }
  fs.writeFileSync(envPath, content, 'utf8');
  console.log('Generated .env with local demo secrets at', envPath);
}

main();

