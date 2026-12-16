import { existsSync } from 'node:fs';
import { defineConfig } from 'prisma/config';

// Prisma does not read .env when a config file exists
if (existsSync('.env')) process.loadEnvFile('.env');

export default defineConfig({
	migrations: {
		seed: 'tsx prisma/seed.ts'
	}
});
