import path from 'node:path';
import { fileURLToPath } from 'node:url';

const probeDir = path.dirname(fileURLToPath(import.meta.url));
const apiNodeModules = path.resolve(probeDir, '../../../../apps/api/node_modules');
const dependency = (name) => path.join(apiNodeModules, ...name.split('/'));

export default {
  resolve: {
    alias: [
      { find: /^reflect-metadata$/, replacement: dependency('reflect-metadata') },
      { find: /^@nestjs\/common$/, replacement: dependency('@nestjs/common') },
      { find: /^@nestjs\/testing$/, replacement: dependency('@nestjs/testing') },
      { find: /^socket\.io-client$/, replacement: dependency('socket.io-client') },
      { find: /^socket\.io$/, replacement: dependency('socket.io') },
      { find: /^vitest$/, replacement: dependency('vitest') },
    ],
  },
};
