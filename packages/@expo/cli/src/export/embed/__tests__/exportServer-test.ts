import { getConfig } from '@expo/config';
import spawnAsync from '@expo/spawn-async';
import fs from 'fs';
import { vol } from 'memfs';

import type { MetroBundlerDevServer } from '../../../start/server/metro/MetroBundlerDevServer';
import { exportStandaloneServerAsync } from '../exportServer';

jest.mock('../../../log');
jest.mock('../../exportStaticAsync', () => ({ exportApiRoutesStandaloneAsync: jest.fn() }));
jest.mock('node:fs', () => require('memfs').fs);

afterEach(() => {
  jest.restoreAllMocks();
  vol.reset();
});

it('writes the deployed server URL when the router origin is true', async () => {
  jest.replaceProperty(process, 'env', {
    ...process.env,
    BUILT_PRODUCTS_DIR: undefined,
    EAS_BUILD: '1',
    EXPO_NO_DEPLOY: '0',
    EXPO_OFFLINE: '0',
    EXPO_UNSTABLE_DEPLOY_SERVER: '1',
  });
  vol.fromJSON({
    '/app/app.json': JSON.stringify({
      expo: { name: 'test', slug: 'test', extra: { router: { origin: true } } },
    }),
    '/app/package.json': JSON.stringify({ name: 'test', version: '1.0.0' }),
  });
  const stdout = JSON.stringify({ url: 'https://app.example.com' });
  jest.mocked(spawnAsync).mockResolvedValueOnce({
    pid: 1,
    output: [stdout],
    stdout,
    stderr: '',
    status: 0,
    signal: null,
  });

  const { exp, pkg } = getConfig('/app', { skipSDKVersionRequirement: true });
  // The API route export is mocked, so this test does not need a Metro server.
  const devServer = {} as MetroBundlerDevServer;
  await exportStandaloneServerAsync('/app', devServer, {
    exp,
    pkg,
    files: new Map(),
    options: {
      eager: true,
      platform: 'ios',
      dev: false,
      entryFile: 'index.js',
      bundleOutput: '/app/main.jsbundle',
      resetCache: false,
      sourcemapUseAbsolutePath: false,
      verbose: false,
    },
  });

  expect(JSON.parse(fs.readFileSync('/app/app.json', 'utf8')).expo.extra.router).toEqual({
    origin: true,
    generatedOrigin: 'https://app.example.com',
  });
});
