import sharedConfig from '@teo-garcia/vitest-config-shared/next'
import { configDefaults, defineConfig, mergeConfig } from 'vitest/config'

const serverTestFiles = ['**/*.server.test.ts']

const browserProject = mergeConfig(
  defineConfig(sharedConfig),
  defineConfig({
    optimizeDeps: {
      include: ['@tanstack/react-query', 'better-themes'],
    },
    test: {
      name: 'browser',
      setupFiles: ['./vitest.setup.ts'],
      exclude: [...configDefaults.exclude, ...serverTestFiles],
    },
  })
)

const serverProject = defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    name: 'server',
    globals: true,
    environment: 'node',
    include: serverTestFiles,
    exclude: [...configDefaults.exclude, '**/.next/**'],
  },
})

// Browser and server tests are projects of one run, so coverage is one total.
export default defineConfig({
  test: {
    coverage: sharedConfig.test?.coverage,
    projects: [browserProject, serverProject],
  },
})
