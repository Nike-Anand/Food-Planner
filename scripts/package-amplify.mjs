import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const rootDir = process.cwd();
const amplifyDir = path.join(rootDir, '.amplify-hosting');
const computeDir = path.join(amplifyDir, 'compute', 'default');
const staticDir = path.join(amplifyDir, 'static');

console.log('Cleaning previous build artifacts...');
if (fs.existsSync(amplifyDir)) {
  fs.rmSync(amplifyDir, { recursive: true, force: true });
}

fs.mkdirSync(computeDir, { recursive: true });
fs.mkdirSync(path.join(staticDir, '_next', 'static'), { recursive: true });

console.log('Copying standalone build to compute/default...');
const standaloneDir = path.join(rootDir, '.next', 'standalone');
fs.cpSync(standaloneDir, computeDir, { recursive: true });

console.log('Copying static assets to static/_next/static and public files...');
const nextStaticDir = path.join(rootDir, '.next', 'static');
fs.cpSync(nextStaticDir, path.join(staticDir, '_next', 'static'), { recursive: true });

const publicDir = path.join(rootDir, 'public');
if (fs.existsSync(publicDir)) {
  fs.cpSync(publicDir, staticDir, { recursive: true });
  fs.cpSync(publicDir, path.join(computeDir, 'public'), { recursive: true });
}

// Copy .next/static to compute/default/.next/static as well for standalone node server
fs.cpSync(nextStaticDir, path.join(computeDir, '.next', 'static'), { recursive: true });

// Copy environment variables into compute/default/.env.production
const envContent = `NEXT_PUBLIC_SUPABASE_URL=https://jjhaibclgcxvnoqmlafu.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_b-cBIqE7r0Pov-JjHP18UA_cirHafhx
NEXT_PUBLIC_FLAGSMITH_ENV_KEY=XwttovMMSnU3HSHuwaDeBz
NEXT_PUBLIC_FLAGSMITH_ENVIRONMENT_ID=XwttovMMSnU3HSHuwaDeBz
FLAGSMITH_SERVER_KEY=ser.AfuMnuiErg8Umw3D4AvswR
PORT=3000
NODE_ENV=production
`;
fs.writeFileSync(path.join(computeDir, '.env.production'), envContent);
fs.writeFileSync(path.join(computeDir, '.env'), envContent);

const manifest = {
  version: 1,
  framework: {
    name: "next",
    version: "16.4.6"
  },
  routes: [
    {
      path: "/_next/static/*",
      target: {
        kind: "Static",
        cacheControl: "public, max-age=31536000, immutable"
      }
    },
    {
      path: "/*.*",
      target: {
        kind: "Static"
      },
      fallback: {
        kind: "Compute",
        src: "default"
      }
    },
    {
      path: "/*",
      target: {
        kind: "Compute",
        src: "default"
      }
    }
  ],
  computeResources: [
    {
      name: "default",
      runtime: "nodejs20.x",
      entrypoint: "server.js"
    }
  ]
};

fs.writeFileSync(
  path.join(amplifyDir, 'deploy-manifest.json'),
  JSON.stringify(manifest, null, 2)
);

console.log('Packaging .amplify-hosting bundle into deploy.zip with POSIX paths...');
const zipFile = path.join(rootDir, 'deploy.zip');
if (fs.existsSync(zipFile)) {
  fs.unlinkSync(zipFile);
}

// Use native tar.exe with zip format so directory entries use POSIX forward slashes
execSync(`tar.exe -a -c -f deploy.zip -C "${amplifyDir}" compute static deploy-manifest.json`, {
  stdio: 'inherit'
});

console.log('Successfully created deploy.zip for AWS Amplify Hosting!');
