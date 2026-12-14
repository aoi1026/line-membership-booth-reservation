// PM2 process for the demo. Listens on localhost only; nginx proxies the public domain to it.
module.exports = {
  apps: [
    {
      name: "tmc-demo",
      cwd: __dirname,
      script: "node_modules/next/dist/bin/next",
      args: "start -p 3310 -H 127.0.0.1",
      env: { NODE_ENV: "production" },
      max_memory_restart: "300M",
    },
  ],
};
