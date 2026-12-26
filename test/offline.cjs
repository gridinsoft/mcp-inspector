// Fail closed if any network path is used by a local-only CLI or stdio process.
const forbidden = () => { process.stderr.write('Unexpected network request\n'); process.exit(97); };
globalThis.fetch = forbidden;
for (const name of ['http','https']) {
  const lib = require('node:'+name);
  lib.get = lib.request = forbidden;
}
require('node:net').Socket.prototype.connect = forbidden;
require('node:dns').lookup = require('node:dns').promises.lookup = forbidden;
