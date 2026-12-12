import { defineConfig } from 'vitest/config'
import { resolve } from 'node:path'

const dshStub = resolve(import.meta.dirname, 'tests/stubs/dsh.ts')

export default defineConfig({
  resolve: {
    alias: {
      '@deepseek-ai/cordis': dshStub,
      '@deepseek-ai/schemastery': dshStub,
      '@deepseek-ai/dsh-skill': dshStub,
      '@deepseek-ai/dsh-tools': dshStub,
      '@deepseek-ai/dsh-fs': dshStub,
      '@deepseek-ai/dsh-credentials': dshStub,
      '@deepseek-ai/dsh-error': dshStub,
      '@deepseek-ai/dsh-client-store': dshStub,
      '@deepseek-ai/dsh-client-ui-primitives/client': dshStub,
      '@deepseek-ai/dsh-client-ui-primitives': dshStub,
      '@deepseek-ai/dsh-client-ui-slots/client': dshStub,
      '@deepseek-ai/dsh-client-ui-settings/client': dshStub,
      '@deepseek-ai/dsh-client-ui-plugin-manager/client': dshStub,
      '@deepseek-ai/dsh-client-locale/client': dshStub,
      '@deepseek-ai/dsh-api-remotes/client': dshStub,
    },
  },
  test: {
    include: ['tests/**/*.spec.ts'],
    // packaging.spec.ts cleans and rebuilds shared lib/ and assets/vendor-skills/
    // consumed by dsh-compat.spec.ts, so run test files sequentially.
    fileParallelism: false,
  },
})
