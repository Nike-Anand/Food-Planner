import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const rootDir = process.cwd();
const stageDir = path.join(rootDir, '.ec2-package');

console.log('1. Preparing staging directory for EC2 package...');
if (fs.existsSync(stageDir)) {
  fs.rmSync(stageDir, { recursive: true, force: true });
}
fs.mkdirSync(stageDir, { recursive: true });

console.log('2. Copying standalone build...');
const standaloneDir = path.join(rootDir, '.next', 'standalone');
fs.cpSync(standaloneDir, stageDir, { recursive: true });

console.log('3. Copying static assets and public files...');
const nextStaticDir = path.join(rootDir, '.next', 'static');
fs.cpSync(nextStaticDir, path.join(stageDir, '.next', 'static'), { recursive: true });

const publicDir = path.join(rootDir, 'public');
if (fs.existsSync(publicDir)) {
  fs.cpSync(publicDir, path.join(stageDir, 'public'), { recursive: true });
}

const envContent = `NEXT_PUBLIC_SUPABASE_URL=https://jjhaibclgcxvnoqmlafu.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_b-cBIqE7r0Pov-JjHP18UA_cirHafhx
NEXT_PUBLIC_FLAGSMITH_ENV_KEY=XwttovMMSnU3HSHuwaDeBz
NEXT_PUBLIC_FLAGSMITH_ENVIRONMENT_ID=XwttovMMSnU3HSHuwaDeBz
FLAGSMITH_SERVER_KEY=ser.AfuMnuiErg8Umw3D4AvswR
PORT=80
NODE_ENV=production
`;
fs.writeFileSync(path.join(stageDir, '.env.production'), envContent);
fs.writeFileSync(path.join(stageDir, '.env'), envContent);

console.log('4. Creating app.tar.gz...');
const tarFile = path.join(rootDir, 'app.tar.gz');
if (fs.existsSync(tarFile)) {
  fs.unlinkSync(tarFile);
}

// Compress using bsdtar
execSync(`tar.exe -czf "${tarFile}" -C "${stageDir}" .`, { stdio: 'inherit' });

const stats = fs.statSync(tarFile);
console.log(`Package created: app.tar.gz (${(stats.size / 1024 / 1024).toFixed(2)} MB)`);
