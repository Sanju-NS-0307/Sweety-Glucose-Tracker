import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';

// Workspace scripts execute with `server/` as the current directory, while the
// documented local environment file lives in the repository root.
export const rootEnvPath = fileURLToPath(new URL('../../.env', import.meta.url));
dotenv.config({ path: rootEnvPath });
