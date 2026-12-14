import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { defineConfig } from 'vite';

const jobs = new Map();

function mp4ExportPlugin() {
  return {
    name: 'math-dash-mp4-export',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        // 1. Start MP4 export job
        if (req.method === 'POST' && req.url === '/api/export-mp4') {
          let body = '';
          req.on('data', (chunk) => {
            body += chunk.toString();
          });
          req.on('end', () => {
            try {
              const { blueprint, fps = 60, duration = null } = JSON.parse(body || '{}');
              const jobId = `job-${Date.now()}`;
              const outDir = path.resolve('out');
              fs.mkdirSync(outDir, { recursive: true });

              const slug = (blueprint?.albumTitle || 'math-dash')
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, '-');
              const bpPath = path.join(outDir, `${jobId}-blueprint.json`);
              const mp4Name = `${slug}-youtube-short-${fps}fps.mp4`;
              const mp4Path = path.join(outDir, `${jobId}-${mp4Name}`);

              fs.writeFileSync(bpPath, JSON.stringify(blueprint, null, 2));

              const addr = server.httpServer.address();
              const port = typeof addr === 'object' && addr ? addr.port : 5176;
              const renderUrl = `http://127.0.0.1:${port}/?render=1`;

              const job = {
                id: jobId,
                status: 'rendering',
                progress: 0,
                frameInfo: 'Starting 1080×1920 renderer...',
                mp4Path,
                mp4Name,
                error: null,
              };
              jobs.set(jobId, job);

              const spawnArgs = [
                path.resolve('export-video.mjs'),
                bpPath,
                '--fps',
                String(fps),
                '--url',
                renderUrl,
                '--out',
                mp4Path,
              ];
              if (duration) {
                spawnArgs.push('--duration', String(duration));
              }

              const child = spawn(process.execPath, spawnArgs, {
                cwd: process.cwd(),
              });

              child.stdout.on('data', (data) => {
                const lines = data.toString().split(/\r?\n/);
                for (const line of lines) {
                  const m = line.match(/^PROGRESS\s+(\d+\/\d+)\s+(\d+)%\s+(.+)$/);
                  if (m) {
                    job.frameInfo = `Frame ${m[1]} (${m[3]})`;
                    job.progress = Number(m[2]);
                  }
                }
              });

              let errLog = '';
              child.stderr.on('data', (d) => {
                errLog += d.toString();
              });

              child.on('close', (code) => {
                try {
                  fs.unlinkSync(bpPath);
                } catch {}
                if (code === 0 && fs.existsSync(mp4Path)) {
                  job.status = 'done';
                  job.progress = 100;
                  job.frameInfo = 'Ready to download!';
                } else {
                  job.status = 'error';
                  job.error = errLog.slice(-400) || `Exporter exited with code ${code}`;
                }
              });

              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ jobId }));
            } catch (err) {
              res.statusCode = 400;
              res.end(JSON.stringify({ error: String(err) }));
            }
          });
          return;
        }

        // 2. Poll job status
        if (req.method === 'GET' && req.url?.startsWith('/api/export-status/')) {
          const jobId = req.url.replace('/api/export-status/', '').split('?')[0];
          const job = jobs.get(jobId);
          if (!job) {
            res.statusCode = 404;
            res.end(JSON.stringify({ error: 'Job not found' }));
            return;
          }
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              status: job.status,
              progress: job.progress,
              frameInfo: job.frameInfo,
              mp4Name: job.mp4Name,
              error: job.error,
            })
          );
          return;
        }

        // 3. Download finished MP4
        if (req.method === 'GET' && req.url?.startsWith('/api/download/')) {
          const jobId = req.url.replace('/api/download/', '').split('?')[0];
          const job = jobs.get(jobId);
          if (!job || job.status !== 'done' || !fs.existsSync(job.mp4Path)) {
            res.statusCode = 404;
            res.end('Video not ready');
            return;
          }
          const stat = fs.statSync(job.mp4Path);
          res.setHeader('Content-Type', 'video/mp4');
          res.setHeader('Content-Length', stat.size);
          res.setHeader('Content-Disposition', `attachment; filename="${job.mp4Name}"`);
          fs.createReadStream(job.mp4Path).pipe(res);
          return;
        }

        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [mp4ExportPlugin()],
});
