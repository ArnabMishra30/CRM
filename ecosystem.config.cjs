/**
 * PM2 process definitions for SOMS — runs alongside byapar on the same server.
 *
 * Ports (change here AND in the env files / nginx if you need different ones):
 *   soms-api  → 4100   (Express API; reads backend/.env, which sets PORT=4100)
 *   soms-web  → 3002   (Next.js production server)
 *
 * The backend loads its own backend/.env (dotenv), so its config lives there.
 * The frontend bakes NEXT_PUBLIC_* at BUILD time, so build it with the
 * production frontend/.env.local in place before starting this.
 *
 * Usage (from the repo root on the server):
 *   pm2 start ecosystem.config.cjs
 *   pm2 save                 # persist across reboots (also run `pm2 startup` once)
 *   pm2 reload ecosystem.config.cjs   # zero-downtime reload after a deploy
 *   pm2 logs soms-api        # tail logs
 */
module.exports = {
  apps: [
    {
      name: 'soms-api',
      cwd: './backend',
      script: 'src/server.js',
      interpreter: 'node',
      instances: 1,
      exec_mode: 'fork',
      max_memory_restart: '400M',
      time: true,
      env: {
        NODE_ENV: 'production',
        // PORT and all other settings come from backend/.env
      },
    },
    {
      name: 'soms-web',
      cwd: './frontend',
      script: 'node_modules/next/dist/bin/next',
      args: 'start -p 3002',
      interpreter: 'node',
      instances: 1,
      exec_mode: 'fork',
      max_memory_restart: '500M',
      time: true,
      env: {
        NODE_ENV: 'production',
      },
    },
  ],
};
