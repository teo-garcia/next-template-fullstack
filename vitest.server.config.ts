import { configDefaults, defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    environment: 'node',
    include: ['**/*.server.test.ts'],
    exclude: [...configDefaults.exclude, '**/.next/**'],
  },
})
