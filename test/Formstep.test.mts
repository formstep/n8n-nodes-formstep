import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { NodeApiError, NodeOperationError } from 'n8n-workflow'

vi.mock('../nodes/Formstep/GenericFunctions', () => ({
  formstepApiRequest: vi.fn(),
}))

import { formstepApiRequest } from '../nodes/Formstep/GenericFunctions'
import { Formstep } from '../nodes/Formstep/Formstep.node'

const mockedRequest = formstepApiRequest as unknown as ReturnType<typeof vi.fn>

beforeEach(() => {
  mockedRequest.mockReset()
})

const NODE = { name: 'Formstep', type: 'formstep', typeVersion: 1 }
const RESUME_URL = 'https://n8n.example/webhook-waiting/123'

function respond(handler: (method: string, params: Record<string, unknown>) => unknown) {
  mockedRequest.mockImplementation((_context: unknown, method: string, params: Record<string, unknown> = {}) =>
    Promise.resolve(handler(method, params))
  )
}

function calledWith(method: string, params: Record<string, unknown>) {
  return expect(mockedRequest).toHaveBeenCalledWith(expect.anything(), method, params)
}

/** The params of the one `method` call, so a test can assert on what the node sent. */
function sentParams(method: string): Record<string, unknown> {
  const call = mockedRequest.mock.calls.find((candidate) => candidate[1] === method)
  if (!call) throw new Error(`${method} was not called`)
  return call[2] as Record<string, unknown>
}

/**
 * An IExecuteFunctions stand-in: one item per entry of `parameters`, each
 * entry naming the node parameters for that item.
 */
interface ExecuteOptions {
  resumeUrl?: string
  continueOnFail?: boolean
  /** Binary fields of every input item, by field name. */
  binary?: Record<string, { mimeType: string; fileName?: string; bytes: Buffer }>
}

function makeExecuteContext(parameters: Array<Record<string, unknown>>, options: ExecuteOptions = {}) {
  const binaryField = (name: string) => {
    const file = options.binary?.[name]
    if (!file) throw new NodeOperationError(NODE as never, `This operation expects the node's input data to contain a binary file '${name}'`)
    return file
  }
  return {
    getInputData: vi.fn().mockReturnValue(parameters.map(() => ({ json: {} }))),
    getNodeParameter: vi.fn((name: string, itemIndex: number, fallback?: unknown) => {
      const value = parameters[itemIndex]?.[name]
      return value === undefined ? fallback : value
    }),
    evaluateExpression: vi.fn((expression: string) => (expression === '{{ $execution.resumeUrl }}' ? options.resumeUrl : undefined)),
    continueOnFail: vi.fn().mockReturnValue(options.continueOnFail ?? false),
    getNode: vi.fn().mockReturnValue(NODE),
    helpers: {
      assertBinaryData: vi.fn((_itemIndex: number, name: string) => {
        const { mimeType, fileName } = binaryField(name)
        return { mimeType, fileName, data: '' }
      }),
      getBinaryDataBuffer: vi.fn(async (_itemIndex: number, name: string) => binaryField(name).bytes),
      httpRequest: vi.fn().mockResolvedValue(''),
      returnJsonArray: (input: unknown) => (Array.isArray(input) ? input : [input]).map((json) => ({ json })),
      constructExecutionMetaData: (items: Array<{ json: unknown }>, { itemData }: { itemData: { item: number } }) =>
        items.map((item) => ({ ...item, pairedItem: itemData })),
    },
  }
}

function makeLoadOptionsContext(currentParameters: Record<string, unknown> = {}) {
  return {
    getNode: vi.fn().mockReturnValue(NODE),
    getCurrentNodeParameter: vi.fn((name: string) => currentParameters[name]),
  }
}

async function run(parameters: Array<Record<string, unknown>>, options?: ExecuteOptions) {
  const ctx = makeExecuteContext(parameters, options)
  const [items] = await new Formstep().execute.call(ctx as never)
  return items
}

async function runWithContext(parameters: Array<Record<string, unknown>>, options?: ExecuteOptions) {
  const ctx = makeExecuteContext(parameters, options)
  const [items] = await new Formstep().execute.call(ctx as never)
  return { items, ctx }
}

const CREATE = { resource: 'request', operation: 'create', formId: 'form_1' }

describe('Formstep node description', () => {
  it('uses Formstep branding with a capital F and is usable as an AI tool', () => {
    const node = new Formstep()

    expect(node.description.displayName).toBe('Formstep')
    expect(node.description.name).toBe('formstep')
    expect(node.description.description).toContain('Formstep')
    expect(node.description.description).not.toContain('formstep')
    expect(node.description.usableAsTool).toBe(true)
    expect(node.description.icon).toEqual({ light: 'file:formstep-logo.svg', dark: 'file:formstep-logo.dark.svg' })
    expect(node.description.credentials).toEqual([
      { name: 'formstepApi', required: true, displayOptions: { show: { authentication: ['apiKey'] } } },
      { name: 'formstepOAuth2Api', required: true, displayOptions: { show: { authentication: ['oAuth2'] } } },
    ])
  })

  it('defaults new nodes to an API key and keeps OAuth2 for nodes saved before version 4', () => {
    const node = new Formstep()
    const authentication = node.description.properties.filter((property) => property.name === 'authentication')

    expect(authentication.map((property) => [property.default, property.displayOptions?.show?.['@version']])).toEqual([
      ['oAuth2', [{ _cnd: { lt: 4 } }]],
      ['apiKey', [{ _cnd: { gte: 4 } }]],
    ])
    expect(authentication[0].options?.map((option) => 'value' in option && option.value)).toEqual(['apiKey', 'oAuth2'])
  })

  it('offers the Request resource with its six operations', () => {
    const node = new Formstep()
    const resource = node.description.properties.find((property) => property.name === 'resource')
    const operation = node.description.properties.find((property) => property.name === 'operation')

    expect(resource?.options).toEqual([{ name: 'Request', value: 'request' }])
    expect(operation?.options?.map((option) => 'value' in option && option.value)).toEqual([
      'cancel',
      'create',
      'get',
      'getAll',
      'remind',
      'replayCallback',
    ])
    expect(operation?.default).toBe('create')
  })

  it('loads prefill and context keys per selected form', () => {
    const node = new Formstep()
    const prefill = node.description.properties.find((property) => property.name === 'prefill')
    const context = node.description.properties.find((property) => property.name === 'context')
    const readonly = node.description.properties.find((property) => property.name === 'readonly')
    const keyOf = (collection: typeof prefill) => collection?.options?.[0] && 'values' in collection.options[0] ? collection.options[0].values[0] : undefined

    expect(keyOf(prefill)?.typeOptions).toEqual({ loadOptionsMethod: 'getPrefillKeys', loadOptionsDependsOn: ['formId'] })
    expect(keyOf(context)?.typeOptions).toEqual({ loadOptionsMethod: 'getContextKeys', loadOptionsDependsOn: ['formId'] })
    expect(readonly).toMatchObject({ type: 'multiOptions', typeOptions: { loadOptionsMethod: 'getPrefillKeys', loadOptionsDependsOn: ['formId'] } })
  })

  it('is registered next to the trigger in package.json', () => {
    const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { version: string; n8n: { nodes: string[] } }

    expect(pkg.version).toBe('0.15.1')
    expect(pkg.n8n.nodes).toEqual(['dist/nodes/Formstep/Formstep.node.js', 'dist/nodes/Formstep/FormstepTrigger.node.js'])
  })

  it('names the node and its default version in its codex, as n8n verification reads them', () => {
    const codex = JSON.parse(readFileSync(new URL('../nodes/Formstep/Formstep.node.json', import.meta.url), 'utf8')) as Record<string, unknown>
    const { name, defaultVersion } = new Formstep().description

    expect(codex).toMatchObject({ node: 'n8n-nodes-formstep.formstep', nodeVersion: '5.0', codexVersion: '1.0' })
    expect(codex.node).toBe(`n8n-nodes-formstep.${name}`)
    expect(codex.nodeVersion).toBe(defaultVersion?.toFixed(1))
  })

  it('ships an importable example workflow that creates a request, waits, and reads the outcome', () => {
    const workflow = JSON.parse(readFileSync(new URL('../examples/formstep-request-wait.json', import.meta.url), 'utf8')) as {
      nodes: Array<{ name: string; type: string; parameters: Record<string, unknown> }>
      connections: Record<string, { main: Array<Array<{ node: string }>> }>
      active: boolean
    }

    expect(workflow.active).toBe(false)
    const types = workflow.nodes.map((node) => node.type)
    expect(types).toContain('n8n-nodes-formstep.formstep')
    expect(types).toContain('n8n-nodes-base.wait')
    const create = workflow.nodes.find((node) => node.type === 'n8n-nodes-formstep.formstep')
    const wait = workflow.nodes.find((node) => node.type === 'n8n-nodes-base.wait')
    expect(create?.parameters).toMatchObject({ operation: 'create', waitForOutcome: true })
    expect(wait?.parameters).toMatchObject({ resume: 'webhook' })
    expect(workflow.connections[create!.name]?.main[0]?.[0]?.node).toBe(wait!.name)
  })

  it('ships an example workflow that builds the form in the request and waits for the outcome', () => {
    const workflow = JSON.parse(readFileSync(new URL('../examples/formstep-request-new-form.json', import.meta.url), 'utf8')) as {
      nodes: Array<{ name: string; type: string; typeVersion: number; parameters: Record<string, unknown> }>
      connections: Record<string, { main: Array<Array<{ node: string }>> }>
      active: boolean
    }

    expect(workflow.active).toBe(false)
    const create = workflow.nodes.find((node) => node.type === 'n8n-nodes-formstep.formstep')
    const wait = workflow.nodes.find((node) => node.type === 'n8n-nodes-base.wait')
    expect(create).toMatchObject({ typeVersion: 5, parameters: { operation: 'create', formSource: 'inline', waitForOutcome: true } })
    expect(create?.parameters.formId).toBeUndefined()
    const blocks = JSON.parse(create?.parameters.formBlocks as string) as Array<{ type: string; key?: string }>
    expect(blocks.filter((block) => block.type === 'hiddenField').map((block) => block.key)).toEqual(['first_name', 'case_id'])
    expect(blocks.some((block) => block.type === 'payment' || block.type === 'scheduleAppointment')).toBe(false)
    expect(workflow.connections[create!.name]?.main[0]?.[0]?.node).toBe(wait!.name)
  })
})
describe('example workflows', () => {
  interface ExampleNode {
    name: string
    type: string
    typeVersion: number
    parameters: Record<string, unknown>
    credentials?: unknown
  }
  interface Example {
    nodes: ExampleNode[]
    connections: Record<string, Record<string, Array<Array<{ node: string; type: string }>>>>
    pinData: Record<string, unknown>
    active: boolean
  }

  const directory = new URL('../examples/', import.meta.url)
  const examples = readdirSync(directory)
    .filter((file) => file.endsWith('.json'))
    .map((file) => [file, JSON.parse(readFileSync(new URL(file, directory), 'utf8')) as Example] as const)

  function example(file: string): Example {
    const found = examples.find(([name]) => name === file)
    if (!found) throw new Error(`examples/${file} is missing`)
    return found[1]
  }

  it.each(examples)('%s imports inactive, without credentials, and connects only nodes it has', (_file, workflow) => {
    expect(workflow.active).toBe(false)
    const names = new Set(workflow.nodes.map((node) => node.name))
    for (const [from, outputs] of Object.entries(workflow.connections)) {
      expect(names.has(from)).toBe(true)
      for (const target of Object.values(outputs).flat(2)) expect(names.has(target.node)).toBe(true)
    }
    expect(workflow.nodes.every((node) => node.credentials === undefined)).toBe(true)
  })

  /** It works on emails, so a first run does send one: to the address on the policy, which the setup says to make your own. */
  const EMAILS_ON_FIRST_RUN = 'formstep-insurance-claims.json'

  it.each(examples)('%s uses the newest node versions, and a first run emails nobody unless its setup says so', (file, workflow) => {
    // Test requests never start a trigger, so a workflow that listens for its own request sends a real one without an invitation.
    const listens = workflow.nodes.some((node) => node.type === 'n8n-nodes-formstep.formstepTrigger')
    for (const node of workflow.nodes.filter((candidate) => candidate.type === 'n8n-nodes-formstep.formstepTrigger')) {
      expect(node.typeVersion).toBe(1.2)
    }
    for (const node of workflow.nodes.filter((candidate) => /^n8n-nodes-formstep\.formstep(Tool)?$/.test(candidate.type))) {
      expect(node.typeVersion).toBe(5)
      if (node.parameters.operation !== 'create' || file === EMAILS_ON_FIRST_RUN) continue
      const real = listens && node.parameters.waitForOutcome !== true
      expect(node.parameters.additionalFields).toMatchObject(real ? { delivery: 'none' } : { test: true })
    }
  })

  it('asks a manager to approve with the receipt attached, waits, and routes every outcome', () => {
    const workflow = example('formstep-expense-approval.json')
    const create = workflow.nodes.find((node) => node.type === 'n8n-nodes-formstep.formstep')
    expect(create?.parameters).toMatchObject({ operation: 'create', waitForOutcome: true, documents: { values: [{ binaryProperty: 'data' }] } })
    const route = workflow.nodes.find((node) => node.type === 'n8n-nodes-base.switch')
    expect(workflow.connections[route!.name]?.main).toHaveLength(4)
  })

  it('reads the invoice with a pinned AI result and keeps the PDF for the supplier', () => {
    const workflow = example('formstep-invoice-ai-confirm.json')
    expect(Object.keys(workflow.pinData)).toEqual(['Read the invoice with AI'])
    const merge = workflow.nodes.find((node) => node.type === 'n8n-nodes-base.merge')
    const create = workflow.nodes.find((node) => node.type === 'n8n-nodes-formstep.formstep')
    expect(workflow.connections[merge!.name]?.main[0]?.[0]?.node).toBe(create!.name)
    expect(create?.parameters).toMatchObject({ waitForOutcome: true, documents: { values: [{ binaryProperty: 'data' }] } })
  })

  it('builds the claim form from a checklist and files each upload', () => {
    const workflow = example('formstep-claim-documents.json')
    const create = workflow.nodes.find((node) => node.type === 'n8n-nodes-formstep.formstep')
    expect(create?.parameters).toMatchObject({ formSource: 'inline', formBlocks: '={{ JSON.stringify($json.blocks) }}', waitForOutcome: true })
    expect(workflow.nodes.some((node) => node.type === 'n8n-nodes-base.readWriteFile')).toBe(true)
  })

  it('reads the loan answers back from Formstep, and outlasts the request before giving up', () => {
    const workflow = example('formstep-loan-failure-paths.json')
    const [create, get] = workflow.nodes.filter((node) => node.type === 'n8n-nodes-formstep.formstep')
    const wait = workflow.nodes.find((node) => node.type === 'n8n-nodes-base.wait')
    const check = workflow.nodes.find((node) => node.type === 'n8n-nodes-base.if')
    expect(create?.parameters).toMatchObject({ operation: 'create', formSource: 'inline', waitForOutcome: true })
    expect(create?.parameters.additionalFields).toMatchObject({ expiresAt: '={{ $now.plus({ days: 7 }).toISO() }}' })
    expect(wait?.parameters).toMatchObject({ httpMethod: 'POST', limitWaitTime: true, resumeAmount: 8, resumeUnit: 'days' })
    expect(get?.parameters).toMatchObject({ operation: 'get', requestId: { value: `={{ $('${create!.name}').item.json.id }}` } })
    expect(create).toMatchObject({ onError: 'continueErrorOutput', retryOnFail: true })
    expect(workflow.connections[create!.name]?.main.map((targets) => targets[0]?.node)).toEqual([wait!.name, 'Form not created'])
    expect(workflow.connections['Form not created']?.main[0]?.[0]?.node).toBe('Follow-up queue')
    expect(workflow.connections[wait!.name]?.main[0]?.[0]?.node).toBe(get!.name)
    expect(workflow.connections[get!.name]?.main[0]?.[0]?.node).toBe(check!.name)
    expect(workflow.connections[check!.name]?.main.map((targets) => targets[0]?.node)).toEqual(['Update the CRM', 'Follow-up queue'])
  })

  it('sends the loan application with the trigger and with a Wait node, and ends each in the same two places', () => {
    const workflow = example('formstep-loan-wait-or-trigger.json')
    const next = (name: string) => workflow.connections[name]?.main.map((targets) => targets.map((target) => target.node))
    const node = (name: string) => workflow.nodes.find((candidate) => candidate.name === name)
    expect(next('Applicant')).toEqual([['Send the link', 'Ask the applicant']])

    expect(node('Send the link')?.parameters).toMatchObject({ formSource: 'existing', formId: { value: '' } })
    expect(node('Send the link')?.parameters.waitForOutcome).not.toBe(true)
    const triggers = workflow.nodes.filter((candidate) => candidate.type === 'n8n-nodes-formstep.formstepTrigger')
    expect(triggers.map((trigger) => [trigger.parameters.event, next(trigger.name)])).toEqual([
      ['request_completed', [['Every answer there?']]],
      ['request_expired', [['Follow-up queue (trigger)']]],
      ['request_canceled', [['Follow-up queue (trigger)']]],
    ])
    expect(next('Every answer there?')).toEqual([['Update the CRM (trigger)'], ['Follow-up queue (trigger)']])

    expect(node('Ask the applicant')?.parameters).toMatchObject({ formSource: 'inline', waitForOutcome: true })
    expect(next('Ask the applicant')).toEqual([['Wait for the applicant'], ['Form not created']])
    expect(next('Wait for the applicant')).toEqual([['Read the request from Formstep']])
    expect(next('Safe to use?')).toEqual([['Update the CRM'], ['Follow-up queue']])
  })

  it('asks for the claim documents, starts again on every ending, and asks once more only on a paid plan', () => {
    const workflow = example('formstep-insurance-claims.json')
    const next = (name: string) => workflow.connections[name]?.main?.map((targets) => targets.map((target) => target.node))
    const node = (name: string) => workflow.nodes.find((candidate) => candidate.name === name)

    const settings = (node('Settings')?.parameters.assignments as { assignments: Array<{ name: string; value: string }> }).assignments
    expect(settings.find(({ name }) => name === 'formstep_plan')?.value).toBe('free')
    expect(node('Ask the customer')?.parameters.additionalFields).toMatchObject({
      delivery: "={{ $('Sort the emails').item.json.formstep_plan === 'free' ? 'none' : 'email' }}",
    })
    expect(node('Decide what is next')?.parameters.jsCode).toContain("claim.round === 1 && claim.formstep_plan !== 'free'")

    const triggers = workflow.nodes.filter((candidate) => candidate.type === 'n8n-nodes-formstep.formstepTrigger')
    expect(triggers.map((trigger) => [trigger.parameters.event, next(trigger.name)])).toEqual([
      ['request_completed', [['One item per file']]],
      ['request_expired', [['Decide what is next']]],
      ['request_canceled', [['Decide what is next']]],
    ])
    expect(next('Ask the customer')).toEqual([['On the Free plan?'], ['Mark it for a person']])
    expect(next('Ask again?')).toEqual([['Ask for a better copy'], ['Finish the claim']])
    expect(next('Ask for a better copy')).toEqual([['Note that we asked again'], ['Finish the claim']])
    expect(next('Finish the claim')).toEqual([['Tell the team']])
  })

  it('gives the agent Formstep tools with one $fromAI key per value', () => {
    const workflow = example('formstep-ai-agent-onboarding.json')
    const tools = workflow.nodes.filter((node) => node.type === 'n8n-nodes-formstep.formstepTool')
    expect(tools.map((tool) => tool.parameters.operation)).toEqual(['create', 'get', 'remind'])
    for (const tool of tools) {
      expect(workflow.connections[tool.name]?.ai_tool?.[0]?.[0]?.type).toBe('ai_tool')
      const keys = [...JSON.stringify(tool.parameters).matchAll(/\$fromAI\('([a-z_]+)'/g)].map((match) => match[1])
      expect(new Set(keys).size).toBe(keys.length)
    }
  })
})

describe('Formstep.methods.loadOptions', () => {
  const fields = [
    { key: 'company_name', type: 'text', title: 'Company', prefillable: true },
    { key: 'case_id', type: 'hidden', title: 'Case', prefillable: false, context: true },
    { key: 'total', type: 'number', title: 'Total', prefillable: false, calculated: true },
    { key: 'signature', type: 'signature', title: 'Sign here', prefillable: false },
    { key: 'contacts', type: 'group', repeating: true, members: [] },
  ]

  it('offers prefillable fields for prefill and read-only, and context fields for context', async () => {
    respond(() => ({ published: true, items: fields, hasMore: false }))
    const node = new Formstep()
    const ctx = makeLoadOptionsContext({ formId: 'form_1' })

    expect(await node.methods.loadOptions.getPrefillKeys.call(ctx as never)).toEqual([
      { name: 'Company (company_name)', value: 'company_name' },
      { name: 'contacts', value: 'contacts' },
    ])
    expect(await node.methods.loadOptions.getContextKeys.call(ctx as never)).toEqual([{ name: 'Case (case_id)', value: 'case_id' }])
    calledWith('fields.list', { formId: 'form_1' })
  })

  it('offers the Documents blocks for documents', async () => {
    respond(() => ({
      published: true,
      items: [...fields, { key: 'contract_documents', type: 'documents', title: 'Your contract', prefillable: false }],
      hasMore: false,
    }))
    const ctx = makeLoadOptionsContext({ formId: 'form_1' })

    expect(await new Formstep().methods.loadOptions.getDocumentsKeys.call(ctx as never)).toEqual([
      { name: 'Automatic', value: '', description: "The form's only Documents block. Pick one when the form has several." },
      { name: 'Your contract (contract_documents)', value: 'contract_documents' },
    ])
  })

  it('offers nothing until a form is selected', async () => {
    const node = new Formstep()

    expect(await node.methods.loadOptions.getPrefillKeys.call(makeLoadOptionsContext() as never)).toEqual([])
    expect(await node.methods.loadOptions.getContextKeys.call(makeLoadOptionsContext() as never)).toEqual([])
    expect(mockedRequest).not.toHaveBeenCalled()
  })

  it('lists the forms of the token workspace', async () => {
    respond((method) =>
      method === 'workspaces.list'
        ? { items: [{ id: 'ws_1', name: 'Acme' }], hasMore: false }
        : { items: [{ id: 'f1', name: 'Vendor onboarding', isPublished: true }], hasMore: false, nextCursor: null }
    )

    expect(await new Formstep().methods.loadOptions.getForms.call(makeLoadOptionsContext() as never)).toEqual([
      { name: 'Vendor onboarding', value: 'f1' },
    ])
  })
})

describe('Formstep.execute: create', () => {
  it('creates a request from the form, recipient, prefill, context and read-only keys', async () => {
    respond(() => ({ id: 'req_1', status: 'pending', url: 'https://form.formstep.io/r/rq_1' }))

    const items = await run([
      {
        ...CREATE,
        recipientEmail: 'ada@acme.com',
        prefill: {
          values: [
            { key: 'company_name', value: 'Acme' },
            { key: 'contacts', value: '[{"name":"Ada"}]', json: true },
            { key: 'headcount', value: 42 },
          ],
        },
        context: { values: [{ key: 'case_id', value: 'CASE-9' }] },
        readonly: ['company_name'],
        additionalFields: { recipientName: 'Ada', language: 'de', delivery: 'email' },
      },
    ])

    calledWith('requests.create', {
      formId: 'form_1',
      recipient: { email: 'ada@acme.com', name: 'Ada' },
      prefill: { company_name: 'Acme', contacts: [{ name: 'Ada' }], headcount: 42 },
      context: { case_id: 'CASE-9' },
      readonly: ['company_name'],
      language: 'de',
      delivery: 'email',
    })
    expect(items).toEqual([{ json: { id: 'req_1', status: 'pending', url: 'https://form.formstep.io/r/rq_1' }, pairedItem: { item: 0 } }])
  })

  it('sends only the form when nothing else is set', async () => {
    respond(() => ({ id: 'req_1' }))

    await run([CREATE])

    calledWith('requests.create', { formId: 'form_1' })
  })

  it('derives the idempotency key from the external ID', async () => {
    respond(() => ({ id: 'req_1' }))

    await run([{ ...CREATE, additionalFields: { externalId: 'run-42' } }])

    expect(sentParams('requests.create')).toMatchObject({ externalId: 'run-42', idempotencyKey: 'run-42' })
  })

  it('points the callback at the execution resume URL when waiting for the outcome', async () => {
    respond(() => ({ id: 'req_1' }))
    const ctx = makeExecuteContext([{ ...CREATE, waitForOutcome: true }], { resumeUrl: RESUME_URL })

    await new Formstep().execute.call(ctx as never)

    expect(ctx.evaluateExpression).toHaveBeenCalledWith('{{ $execution.resumeUrl }}', 0)
    expect(sentParams('requests.create')).toMatchObject({ callbackUrl: RESUME_URL })
  })

  it('fails when waiting for the outcome and n8n has no resume URL', async () => {
    await expect(run([{ ...CREATE, waitForOutcome: true }])).rejects.toBeInstanceOf(NodeOperationError)
    expect(mockedRequest).not.toHaveBeenCalled()
  })

  it('names the n8n setting to fix when the resume URL is not HTTPS', async () => {
    const created = run([{ ...CREATE, waitForOutcome: true }], { resumeUrl: 'http://localhost:5678/webhook-waiting/123' })

    await expect(created).rejects.toThrow("Formstep calls back HTTPS addresses only, and this execution's resume URL is http://localhost:5678/webhook-waiting/123")
    await expect(created).rejects.toMatchObject({ description: expect.stringContaining('WEBHOOK_URL') })
    expect(mockedRequest).not.toHaveBeenCalled()
  })

  it('refuses a callback URL of your own together with waiting for the outcome', async () => {
    await expect(
      run([{ ...CREATE, waitForOutcome: true, additionalFields: { callbackUrl: 'https://mine.example/hook' } }], { resumeUrl: RESUME_URL })
    ).rejects.toThrow(/Wait for the Outcome/)
    expect(mockedRequest).not.toHaveBeenCalled()
  })

  it('passes a callback URL of your own through when not waiting', async () => {
    respond(() => ({ id: 'req_1' }))

    await run([{ ...CREATE, additionalFields: { callbackUrl: 'https://mine.example/hook' } }])

    expect(sentParams('requests.create')).toMatchObject({ callbackUrl: 'https://mine.example/hook' })
  })

  it('maps reminders, expiry, metadata and test mode onto the API shapes', async () => {
    respond(() => ({ id: 'req_1' }))

    await run([
      {
        ...CREATE,
        additionalFields: {
          reminders: '2d, 5d',
          expiresAt: '2026-10-01T00:00:00.000Z',
          metadata: '{"runId":"run-42"}',
          test: true,
        },
      },
    ])

    expect(sentParams('requests.create')).toEqual({
      formId: 'form_1',
      reminders: ['2d', '5d'],
      expiresAt: Date.parse('2026-10-01T00:00:00.000Z'),
      metadata: { runId: 'run-42' },
      test: true,
    })
  })

  it('sends an empty reminders list to turn reminders off, and accepts metadata an expression already built', async () => {
    respond(() => ({ id: 'req_1' }))

    await run([{ ...CREATE, additionalFields: { reminders: '', metadata: { ticket: 7 } } }])

    expect(sentParams('requests.create')).toEqual({ formId: 'form_1', reminders: [], metadata: { ticket: 7 } })
  })

  it('uploads each input file as a document and hands it to the request', async () => {
    const pdf = Buffer.from('%PDF-1.7 lease')
    const png = Buffer.from('\x89PNG floor plan')
    let reserved = 0
    respond((method) => {
      if (method === 'documents.create') {
        reserved += 1
        return { id: `doc_${reserved}`, uploadUrl: `https://r2.example/upload/${reserved}` }
      }
      return { id: 'req_1' }
    })

    const { ctx } = await runWithContext(
      [
        {
          ...CREATE,
          documents: {
            values: [
              { binaryProperty: 'data', name: '' },
              { binaryProperty: 'plan', name: 'Floor plan', field: 'appendix' },
            ],
          },
        },
      ],
      {
        binary: {
          data: { mimeType: 'application/pdf', fileName: 'lease.pdf', bytes: pdf },
          plan: { mimeType: 'image/png', fileName: 'plan.png', bytes: png },
        },
      }
    )

    calledWith('documents.create', {
      formId: 'form_1',
      name: 'lease.pdf',
      contentType: 'application/pdf',
      size: pdf.length,
      sha256: createHash('sha256').update(pdf).digest('hex'),
    })
    calledWith('documents.create', {
      formId: 'form_1',
      name: 'Floor plan',
      contentType: 'image/png',
      size: png.length,
      sha256: createHash('sha256').update(png).digest('hex'),
    })
    expect(ctx.helpers.httpRequest).toHaveBeenCalledWith({
      method: 'PUT',
      url: 'https://r2.example/upload/1',
      body: pdf,
      headers: { 'Content-Type': 'application/pdf' },
    })
    expect(ctx.helpers.httpRequest).toHaveBeenCalledWith(expect.objectContaining({ url: 'https://r2.example/upload/2', body: png }))
    expect(sentParams('requests.create')).toEqual({
      formId: 'form_1',
      documents: [{ documentId: 'doc_1' }, { documentId: 'doc_2', field: 'appendix' }],
    })
  })

  it('fails on a missing binary field before reserving anything', async () => {
    await expect(run([{ ...CREATE, documents: { values: [{ binaryProperty: 'data' }] } }])).rejects.toBeInstanceOf(NodeOperationError)
    expect(mockedRequest).not.toHaveBeenCalled()
  })

  it('uploads nothing when another parameter is wrong', async () => {
    await expect(
      run([{ ...CREATE, additionalFields: { expiresAt: 'tomorrow' }, documents: { values: [{ binaryProperty: 'data' }] } }], {
        binary: { data: { mimeType: 'application/pdf', fileName: 'lease.pdf', bytes: Buffer.from('%PDF') } },
      })
    ).rejects.toBeInstanceOf(NodeOperationError)
    expect(mockedRequest).not.toHaveBeenCalled()
  })

  it.each([
    ['metadata that is not JSON', { additionalFields: { metadata: '{oops' } }],
    ['metadata that is not an object', { additionalFields: { metadata: '[1]' } }],
    ['an expiry that is not a date', { additionalFields: { expiresAt: 'tomorrow' } }],
    ['a prefill value flagged as JSON that is not JSON', { prefill: { values: [{ key: 'contacts', value: '[', json: true }] } }],
    ['a prefill entry without a key', { prefill: { values: [{ key: '', value: 'x' }] } }],
    ['a field key listed twice', { prefill: { values: [{ key: 'a', value: '1' }, { key: 'a', value: '2' }] } }],
  ])('rejects %s before calling Formstep', async (_name, parameters) => {
    await expect(run([{ ...CREATE, ...parameters }])).rejects.toBeInstanceOf(NodeOperationError)
    expect(mockedRequest).not.toHaveBeenCalled()
  })
})

describe('Formstep.execute: get, cancel, remind, replay callback', () => {
  it('reads a request', async () => {
    respond(() => ({ id: 'req_1', status: 'completed', answers: { plan: 'pro' } }))

    const items = await run([{ resource: 'request', operation: 'get', requestId: 'req_1' }])

    calledWith('requests.get', { requestId: 'req_1' })
    expect(items[0]?.json).toEqual({ id: 'req_1', status: 'completed', answers: { plan: 'pro' } })
  })

  it('cancels a request with an optional reason', async () => {
    respond(() => ({ id: 'req_1', status: 'canceled' }))

    await run([
      { resource: 'request', operation: 'cancel', requestId: 'req_1', reason: 'duplicate' },
      { resource: 'request', operation: 'cancel', requestId: 'req_2' },
    ])

    calledWith('requests.cancel', { requestId: 'req_1', reason: 'duplicate' })
    calledWith('requests.cancel', { requestId: 'req_2' })
  })

  it('reminds the recipient', async () => {
    respond(() => ({ id: 'req_1', remindersSent: 1 }))

    await run([{ resource: 'request', operation: 'remind', requestId: 'req_1' }])

    calledWith('requests.remind', { requestId: 'req_1' })
  })

  it('replays the callback', async () => {
    respond(() => ({ dispatchId: 'disp_1', eventId: 'evt_1' }))

    const items = await run([{ resource: 'request', operation: 'replayCallback', requestId: 'req_1' }])

    calledWith('requests.replayCallback', { requestId: 'req_1' })
    expect(items[0]?.json).toEqual({ dispatchId: 'disp_1', eventId: 'evt_1' })
  })
})

describe('Formstep.execute: get many', () => {
  const GET_ALL = { resource: 'request', operation: 'getAll', scope: 'form', formId: 'form_1' }

  it('follows the cursor until the limit is reached and emits one item per request', async () => {
    respond((_method, params) =>
      params.cursor
        ? { items: [{ id: 'req_3' }, { id: 'req_4' }], hasMore: false, nextCursor: null }
        : { items: [{ id: 'req_1' }, { id: 'req_2' }], hasMore: true, nextCursor: 'c2' }
    )

    const items = await run([{ ...GET_ALL, returnAll: false, limit: 3, filters: { status: 'pending', externalId: 'run-42' } }])

    calledWith('requests.list', { formId: 'form_1', status: 'pending', externalId: 'run-42', limit: 3 })
    calledWith('requests.list', { formId: 'form_1', status: 'pending', externalId: 'run-42', limit: 1, cursor: 'c2' })
    expect(items.map((item) => item.json)).toEqual([{ id: 'req_1' }, { id: 'req_2' }, { id: 'req_3' }])
    expect(items.every((item, index) => item.pairedItem?.item === 0 && index >= 0)).toBe(true)
  })

  it('returns every page in workspace scope, with the test and outcome filters', async () => {
    respond((method, params) => {
      if (method === 'workspaces.list') return { items: [{ id: 'ws_1', name: 'Acme' }], hasMore: false }
      return params.cursor
        ? { items: [{ id: 'req_2' }], hasMore: false, nextCursor: null }
        : { items: [{ id: 'req_1' }], hasMore: true, nextCursor: 'c2' }
    })

    const items = await run([{ resource: 'request', operation: 'getAll', scope: 'workspace', returnAll: true, filters: { includeTest: true, outcome: 'approve' } }])

    calledWith('requests.list', { workspaceId: 'ws_1', includeTest: true, outcome: 'approve', limit: 100 })
    expect(items.map((item) => item.json)).toEqual([{ id: 'req_1' }, { id: 'req_2' }])
  })

  it('treats a page that claims more without a cursor as an API error', async () => {
    respond(() => ({ items: [{ id: 'req_1' }], hasMore: true, nextCursor: null }))

    await expect(run([{ ...GET_ALL, returnAll: true }])).rejects.toBeInstanceOf(NodeApiError)
  })
})

describe('Formstep.execute: errors', () => {
  it('rethrows an n8n error unchanged when it comes from another copy of n8n-workflow', async () => {
    // n8n's own helpers throw errors built by its own n8n-workflow, which
    // `instanceof` against the copy this package ships does not recognize.
    const foreignError = { name: 'NodeApiError', node: NODE, message: 'Payload too large', httpCode: '413' }
    mockedRequest.mockImplementation(() => {
      throw foreignError
    })

    await expect(run([{ resource: 'request', operation: 'get', requestId: 'req_1' }])).rejects.toBe(foreignError)
  })

  it('stops on the first failing item by default', async () => {
    mockedRequest.mockImplementation(() => {
      throw new NodeApiError(NODE, { message: 'Request not found' }, { httpCode: '404' })
    })

    await expect(run([{ resource: 'request', operation: 'get', requestId: 'req_missing' }])).rejects.toBeInstanceOf(NodeApiError)
  })

  it('emits the error as the item and carries on when continue on fail is set', async () => {
    mockedRequest.mockImplementation((_context: unknown, _method: string, params: { requestId: string }) => {
      if (params.requestId === 'req_missing') throw new NodeApiError(NODE, { message: 'Request not found' }, { httpCode: '404' })
      return Promise.resolve({ id: params.requestId })
    })

    const items = await run(
      [
        { resource: 'request', operation: 'get', requestId: 'req_missing' },
        { resource: 'request', operation: 'get', requestId: 'req_1' },
      ],
      { continueOnFail: true }
    )

    expect(items).toEqual([
      // n8n rewrites a 404 into its own wording; the node forwards that message as the item.
      { json: { error: 'The resource you are requesting could not be found' }, pairedItem: { item: 0 } },
      { json: { id: 'req_1' }, pairedItem: { item: 1 } },
    ])
  })
})
