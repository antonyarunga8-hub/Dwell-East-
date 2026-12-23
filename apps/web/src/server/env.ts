import 'server-only';
import { loadServerEnv, type ServerEnv } from '@dwell-east/config';

let cached: ServerEnv | null = null;
export function serverEnv(): ServerEnv {
  if (!cached) cached = loadServerEnv(process.env);
  return cached;
}
