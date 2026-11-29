import { execSync } from 'node:child_process';
import fs from 'node:fs';
import https from 'node:https';
import path from 'node:path';

const APP_ID = 'd22r09eohubic6';
const BRANCH = 'main';
const REGION = 'us-east-1';
const ZIP_PATH = path.join(process.cwd(), 'deploy.zip');

function uploadFile(filePath, uploadUrl) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(uploadUrl);
    const stats = fs.statSync(filePath);
    const req = https.request(
      {
        hostname: parsed.hostname,
        port: 443,
        path: parsed.pathname + parsed.search,
        method: 'PUT',
        headers: {
          'Content-Type': 'application/zip',
          'Content-Length': stats.size,
        },
        timeout: 300000,
      },
      (res) => {
        let body = '';
        res.on('data', (c) => (body += c));
        res.on('end', () => {
          console.log(`\nUpload response status: ${res.statusCode} ${res.statusMessage}`);
          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve();
          } else {
            reject(new Error(`Upload failed (${res.statusCode}): ${body}`));
          }
        });
      }
    );

    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Upload timed out'));
    });

    let uploaded = 0;
    const stream = fs.createReadStream(filePath);
    stream.on('data', (chunk) => {
      uploaded += chunk.length;
      const pct = ((uploaded / stats.size) * 100).toFixed(1);
      process.stdout.write(
        `\rUploading: ${pct}% (${(uploaded / 1024 / 1024).toFixed(2)} MB / ${(stats.size / 1024 / 1024).toFixed(2)} MB)`
      );
    });
    stream.on('error', reject);
    stream.pipe(req);
  });
}

async function main() {
  console.log('1. Checking existing jobs to cancel any pending/running job...');
  try {
    const listOut = execSync(
      `aws amplify list-jobs --no-cli-pager --app-id ${APP_ID} --branch-name ${BRANCH} --region ${REGION}`,
      { encoding: 'utf-8' }
    );
    const { jobSummaries = [] } = JSON.parse(listOut);
    for (const job of jobSummaries) {
      if (job.status === 'PENDING' || job.status === 'RUNNING') {
        console.log(`Cancelling job ${job.jobId} (status: ${job.status})...`);
        try {
          execSync(
            `aws amplify stop-job --no-cli-pager --app-id ${APP_ID} --branch-name ${BRANCH} --job-id ${job.jobId} --region ${REGION}`,
            { stdio: 'ignore' }
          );
        } catch (_) {}
      }
    }
  } catch (err) {
    console.warn('Warning checking jobs:', err.message);
  }

  console.log('2. Requesting deployment upload URL from AWS Amplify...');
  const createDepOutput = execSync(
    `aws amplify create-deployment --no-cli-pager --app-id ${APP_ID} --branch-name ${BRANCH} --region ${REGION}`,
    { encoding: 'utf-8' }
  );

  const { jobId, zipUploadUrl } = JSON.parse(createDepOutput);
  console.log(`Job ID created: ${jobId}`);

  console.log(`3. Streaming ${ZIP_PATH} via HTTPS PUT...`);
  await uploadFile(ZIP_PATH, zipUploadUrl);
  console.log('Upload finished!');

  console.log('4. Starting AWS Amplify deployment...');
  const startDepOutput = execSync(
    `aws amplify start-deployment --no-cli-pager --app-id ${APP_ID} --branch-name ${BRANCH} --job-id ${jobId} --region ${REGION}`,
    { encoding: 'utf-8' }
  );
  console.log('Deployment started successfully:');
  console.log(startDepOutput);
}

main().catch((err) => {
  console.error('Deployment error:', err);
  process.exit(1);
});
