jest.mock('expo-constants', () => ({
  expoConfig: { extra: { router: { origin: true } } },
}));

afterEach(() => jest.restoreAllMocks());

it('leaves window.location unset in production when origin is true', () => {
  jest.replaceProperty(process, 'env', { ...process.env, NODE_ENV: 'production' });

  require('../location/install.native');

  expect(window.location).toBeUndefined();
});
