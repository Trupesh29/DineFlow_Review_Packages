const net = require('node:net');
const originalConnect = net.Socket.prototype.connect;

net.Socket.prototype.connect = function guardedConnect(...args) {
  const options = typeof args[0] === 'object' ? args[0] : null;
  const port = Number(options?.port ?? args[0]);
  const host = String(options?.host ?? (typeof args[1] === 'string' ? args[1] : '127.0.0.1')).toLowerCase();
  if (port === 5433 && ['127.0.0.1', 'localhost', '::1'].includes(host)) {
    const error = new Error('Codex M1A safety probe blocked loopback port 5433');
    error.code = 'ECONNREFUSED';
    process.nextTick(() => this.emit('error', error));
    return this;
  }
  return originalConnect.apply(this, args);
};
