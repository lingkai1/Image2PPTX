import { describe, expect, it } from 'vitest'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import vm from 'node:vm'

const PKG_DIR = resolve(import.meta.dirname, '..')

describe('pptx_craft build & .tgz packaging', () => {
  it(
    'builds lib/index.js, lib/types/index.d.ts, lazy-CJS lib/client.js, and packs a clean self-contained .tgz',
    () => {
      execFileSync(process.execPath, [join(PKG_DIR, 'scripts/build.mjs')], {
        cwd: PKG_DIR,
        stdio: 'pipe',
      })

      expect(existsSync(join(PKG_DIR, 'lib/index.js'))).toBe(true)
      expect(existsSync(join(PKG_DIR, 'lib/types/index.d.ts'))).toBe(true)
      expect(existsSync(join(PKG_DIR, 'lib/client.js'))).toBe(true)

      // 1. Verify lazy-CJS factory loads via mock window.__ModuleLoader__
      const clientCode = readFileSync(join(PKG_DIR, 'lib/client.js'), 'utf8')
      expect(clientCode).not.toContain('@deepseek-ai/dsh-client-ui-primitives/client')
      expect(clientCode).toContain('@deepseek-ai/dsh-client-ui-primitives')

      let registered: any
      const sandbox = {
        window: {
          __ModuleLoader__: {
            load(entry: any) {
              registered = entry
            },
          },
        },
      }
      vm.runInNewContext(clientCode, sandbox)
      expect(registered.id).toBe('pptx_craft')
      expect(typeof registered.factory).toBe('function')
      expect(typeof registered.meta).toBe('function')

      const meta = registered.meta()
      const sheetKeys = Object.keys(meta.stylesheets)
      expect(sheetKeys).toContain('src/client/SettingsView.module.css')
      const cssText = meta.stylesheets['src/client/SettingsView.module.css'].text({})
      expect(typeof cssText).toBe('string')
      expect(cssText.length).toBeGreaterThan(100)

      // 2. Materialize factory(mockRequire) and verify exports + CSS scoping + runtime apply()
      const requiredSpecifiers: string[] = []
      const jsxNode = (type: unknown, props: Record<string, unknown>) => ({ type, props })
      const stubComponent = (name: string) =>
        function StubComponent(props: Record<string, unknown>) {
          return { name, props }
        }
      const mockModules: Record<string, unknown> = {
        react: {},
        'react/jsx-runtime': {
          Fragment: Symbol.for('react.fragment'),
          jsx: jsxNode,
          jsxs: jsxNode,
        },
        '@deepseek-ai/dsh-client-store': {
          createSnapshotStore<T>(initial: T) {
            let value = initial
            const listeners = new Set<() => void>()
            return {
              getSnapshot: () => value,
              set(next: T) {
                value = next
                for (const fn of listeners) fn()
              },
              subscribe(fn: () => void) {
                listeners.add(fn)
                return () => listeners.delete(fn)
              },
            }
          },
        },
        '@deepseek-ai/dsh-client-ui-primitives': {
          Button: stubComponent('Button'),
          SettingsForm: stubComponent('SettingsForm'),
          SettingsSecretField: stubComponent('SettingsSecretField'),
          SettingsValueField: stubComponent('SettingsValueField'),
          Tag: stubComponent('Tag'),
          settingsTextField: (name: string) => ({
            name,
            read: (values: Record<string, unknown>) => String(values[name] ?? ''),
            format: (value: unknown) => String(value ?? ''),
            parse: (text: string) => ({ kind: 'set', value: text }),
          }),
          SettingsFormModel: class {
            private readonly scope: any
            private readonly fields: any[]
            constructor(scope: any, fields: any[]) {
              this.scope = scope
              this.fields = fields
            }
            bind(build: () => unknown) {
              const listeners = new Set<() => void>()
              return {
                getSnapshot: () => build(),
                subscribe(fn: () => void) {
                  listeners.add(fn)
                  return () => listeners.delete(fn)
                },
              }
            }
            shell() {
              return {
                status: 'ready',
                writable: true,
                dirty: false,
                invalid: false,
                saving: false,
                saveFailed: false,
              }
            }
            field(name: string) {
              const snap = this.scope.getSnapshot()
              return {
                text: String(snap?.value?.[name] ?? ''),
                overridden: false,
                invalid: false,
              }
            }
            actions() {
              return {
                save: async () => {},
                discard: () => {},
              }
            }
            dispose() {}
          },
        },
        '@deepseek-ai/cordis': {},
      }

      const mockRequire = (specifier: string) => {
        requiredSpecifiers.push(specifier)
        if (!(specifier in mockModules)) {
          throw new Error(`Unexpected client require specifier: ${specifier}`)
        }
        return mockModules[specifier]
      }

      const materialized = registered.factory(mockRequire)
      expect(Object.prototype.toString.call(materialized)).toBe('[object Module]')
      expect(requiredSpecifiers).not.toContain('@deepseek-ai/dsh-client-ui-primitives/client')
      expect(requiredSpecifiers).toContain('@deepseek-ai/dsh-client-ui-primitives')
      expect(requiredSpecifiers).toContain('@deepseek-ai/dsh-client-store')
      expect(requiredSpecifiers).toContain('react/jsx-runtime')

      expect(materialized.inject).toEqual([
        'slots',
        'locale',
        'remote',
        'remote.credentials',
        'configForms',
      ])
      expect(typeof materialized.apply).toBe('function')
      expect(typeof materialized.SettingsView).toBe('function')

      // Verify apply(mockCtx) registers locale & slot, and SettingsView uses scoped classes present in cssText
      const registeredSlots: any[] = []
      const registeredLocales: any[] = []
      const mockClientCtx = {
        locale: {
          register(ns: string, dicts: unknown) {
            registeredLocales.push({ ns, dicts })
            return () => {}
          },
        },
        configForms: {
          get() {
            return {
              getSnapshot: () => ({
                status: 'ready',
                value: {
                  channel: 'ark-standard',
                  standardModel: 'doubao-seedream-5-5-261028',
                  agentPlanModel: 'doubao-seedream-5.5',
                  customBaseUrl: '',
                  customModel: '',
                },
                base: {},
                user: {},
                writable: true,
                revision: 1,
              }),
              subscribe: () => () => {},
              mutate: async () => true,
            }
          },
        },
        remote: {
          $on: () => () => {},
          credentials: {
            describe: async () => ({ ok: true, value: {} }),
            setSecret: async () => ({ ok: true, value: {} }),
            deleteSecret: async () => ({ ok: true, value: {} }),
          },
        },
        slots: {
          inject: (_name: string, fn: () => () => void) => fn(),
          register(metaObj: any, component: any) {
            registeredSlots.push({ metaObj, component })
            return () => {}
          },
        },
        on: () => () => {},
      }
      const disposeClient = materialized.apply(mockClientCtx)
      expect(registeredLocales).toHaveLength(1)
      expect(registeredLocales[0].ns).toBe('pptxCraft')
      expect(registeredSlots).toHaveLength(1)
      expect(registeredSlots[0].metaObj.key).toBe('pptx_craft')

      const injectedFace = registeredSlots[0].metaObj.inject()
      const rendered = materialized.SettingsView({
        view: 'full',
        t: (key: string) => key,
        usePptxCraftSettings: (selector: (s: any) => any) =>
          selector(injectedFace.hooks.pptxCraftSettings.getSnapshot()),
        save: injectedFace.save,
        discard: injectedFace.discard,
        selectChannel: injectedFace.selectChannel,
        edit: injectedFace.edit,
        resetField: injectedFace.resetField,
        clearCredential: injectedFace.clearCredential,
      })
      const renderedSectionClass = rendered.props.children.props.className
      expect(typeof renderedSectionClass).toBe('string')
      expect(renderedSectionClass).not.toBe('section')
      expect(cssText).toContain(`.${renderedSectionClass}{`)
      disposeClient()

      // 3. Verify Host lib/index.js loads cleanly in real Node.js ESM and resolves <pkgRoot>/assets
      const hostCheckScript = `
        import assert from 'node:assert/strict'
        import { resolve } from 'node:path'
        import * as hostMod from './lib/index.js'

        assert.equal(hostMod.name, 'pptx-craft')
        assert.deepEqual(hostMod.inject, ['skills', 'tools', 'fs'])
        assert.equal(typeof hostMod.Config, 'function')
        assert.equal(typeof hostMod.apply, 'function')

        let registeredProvider
        const registeredTools = []
        const ctx = {
          skills: {
            registerProvider(factory) {
              registeredProvider = factory({})
              return () => {}
            },
          },
          tools: {
            register(tool) {
              registeredTools.push(tool)
              return () => {}
            },
          },
          fs: {},
        }

        const config = hostMod.Config({})
        hostMod.apply(ctx, config)

        assert.ok(registeredProvider, 'expected SkillProvider registration')
        const candidates = await registeredProvider.list({})
        assert.deepEqual(
          candidates.map((c) => c.name),
          ['pptx-craft', 'slide-imagegen', 'hw-style-imagegen', 'pptx-ready-svg', 'svg2pptx'],
        )
        assert.deepEqual(
          candidates.filter((c) => c.invocation.userInvocable).map((c) => c.name),
          ['pptx-craft'],
        )
        assert.equal(candidates[0].resourceBase.kind, 'directory')
        assert.equal(candidates[0].resourceBase.path, resolve(process.cwd(), 'assets'))
        assert.equal(candidates[0].path, resolve(process.cwd(), 'assets/pptx-craft/SKILL.md'))

        const loaded = await registeredProvider.get(candidates[0])
        assert.ok(loaded.content.includes('pptx_craft_generate_image'))
        assert.ok(loaded.content.includes('slide-imagegen'))
        const subSlideImagegen = await registeredProvider.get(candidates[1])
        assert.ok(subSlideImagegen.content.includes('DSH Host Override'))
        const subHwImagegen = await registeredProvider.get(candidates[2])
        assert.ok(subHwImagegen.content.includes('DSH Host Override'))
        assert.deepEqual(registeredTools.map((t) => t.name), ['pptx_craft_generate_image'])
      `
      execFileSync(process.execPath, ['--input-type=module', '-e', hostCheckScript], {
        cwd: PKG_DIR,
        stdio: 'pipe',
      })

      // 4. Verify npm pack produces a clean self-contained .tgz
      const packDir = mkdtempSync(join(tmpdir(), 'pptx-craft-pack-'))
      try {
        const tgzName = execFileSync('npm', ['pack', '--pack-destination', packDir], {
          cwd: PKG_DIR,
          encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'pipe'],
        })
          .trim()
          .split('\n')
          .at(-1)!
        const tgzPath = join(packDir, tgzName)
        const entries = execFileSync('tar', ['-tzf', tgzPath], { encoding: 'utf8' })
          .split('\n')
          .filter(Boolean)

        for (const required of [
          'package/package.json',
          'package/LICENSE',
          'package/NOTICE',
          'package/cordis.patch.yml',
          'package/icon.svg',
          'package/README.md',
          'package/locale/zh.json',
          'package/locale/en.json',
          'package/lib/index.js',
          'package/lib/client.js',
          'package/lib/types/index.d.ts',
          'package/assets/pptx-craft/SKILL.md',
          'package/assets/vendor-skills/slide-imagegen/SKILL.md',
          'package/assets/vendor-skills/slide-imagegen/references/prompting.md',
          'package/assets/vendor-skills/slide-imagegen/references/sample-prompts.md',
          'package/assets/vendor-skills/hw-style-imagegen/SKILL.md',
          'package/assets/vendor-skills/hw-style-imagegen/references/style-guide.md',
          'package/assets/vendor-skills/hw-style-imagegen/scripts/compose_prompt.py',
          'package/assets/vendor-skills/pptx-ready-svg/SKILL.md',
          'package/assets/vendor-skills/pptx-ready-svg/references/svg-authoring-contract.md',
          'package/assets/vendor-skills/pptx-ready-svg/references/minimal-valid.svg',
          'package/assets/vendor-skills/pptx-ready-svg/scripts/validate_pptx_svg.py',
          'package/assets/vendor-skills/svg2pptx/SKILL.md',
          'package/assets/vendor-skills/svg2pptx/scripts/svg_to_editable_pptx.py',
          'package/assets/vendor-skills/svg2pptx/vendor/ppt_master_native/LICENSE',
          'package/assets/vendor-skills/svg2pptx/vendor/ppt_master_native/UPSTREAM.md',
        ]) {
          expect(entries, `missing ${required}`).toContain(required)
        }

        expect(entries.some((e) => e.startsWith('package/tests/'))).toBe(false)
        expect(entries.some((e) => e.startsWith('package/src/'))).toBe(false)
        expect(entries.some((e) => e.includes('__pycache__'))).toBe(false)

        const packedManifest = JSON.parse(
          execFileSync('tar', ['-xOf', tgzPath, 'package/package.json'], { encoding: 'utf8' }),
        )
        expect(packedManifest.name).toBe('pptx_craft')
        expect(packedManifest.license).toBe('Apache-2.0')
        expect(packedManifest.repository.directory).toBe('pptx_craft')
        expect(entries).toContain(`package/${packedManifest.dsh.bundle.patch.replace(/^\.\//, '')}`)
        const manifest = JSON.parse(readFileSync(join(PKG_DIR, 'package.json'), 'utf8'))
        expect(packedManifest.version).toBe(manifest.version)
        expect(packedManifest.engines).toEqual(manifest.engines)
        expect(packedManifest.peerDependencies).toEqual(manifest.peerDependencies)
        expect(JSON.stringify(packedManifest)).not.toContain('workspace:')
        expect(JSON.stringify(packedManifest)).not.toContain('/Users/')
        expect(packedManifest.scripts?.prepare).toBeUndefined()
      } finally {
        rmSync(packDir, { recursive: true, force: true })
      }
    },
    30_000,
  )
})
