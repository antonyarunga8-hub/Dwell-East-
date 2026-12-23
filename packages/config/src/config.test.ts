import { describe, expect, it } from 'vitest';
import { integrationStatus, loadServerEnv } from './index';

describe('loadServerEnv', () => {
  it('defaults to a safe development configuration', () => {
    const env = loadServerEnv({});
    expect(env.APP_ENV).toBe('development');
    expect(env.DARAJA_ENV).toBe('sandbox');
    expect(env.PAYMENTS_ENABLED).toBe(false);
    expect(integrationStatus(env).daraja).toBe(false);
  });
  it('refuses dev auth in production', () => {
    expect(() => loadServerEnv({ APP_ENV: 'production', DATA_STORE: 'firestore', DEV_AUTH_ENABLED: 'true' })).toThrow();
  });
  it('refuses the memory store in staging', () => {
    expect(() => loadServerEnv({ APP_ENV: 'staging' })).toThrow();
  });
  it('refuses production Daraja outside production', () => {
    expect(() => loadServerEnv({ DARAJA_ENV: 'production' })).toThrow();
  });
});
