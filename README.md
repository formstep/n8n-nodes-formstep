# n8n-nodes-formstep

[![npm](https://img.shields.io/npm/v/n8n-nodes-formstep)](https://www.npmjs.com/package/n8n-nodes-formstep)

[Formstep](https://formstep.io) nodes for [n8n](https://n8n.io). Send anyone a branded form made for them, prefilled with what you already know, pause the workflow until they answer, and carry on with validated answers keyed by stable field keys.

![An n8n workflow that sends a supplier a prefilled approval request, waits for the answer and routes approve, decline, changes and no answer](https://formstep.io/docs/guides/n8n/n8n-wait-for-outcome.png)

## What you can build

Start with [Send a request and wait for the answer](https://formstep.io/docs/guides/n8n/send-a-request/), which builds the core workflow step by step. The other guides and the workflows you can import from [`examples/`](examples/):

| Use case | Guide | Workflow |
| --- | --- | --- |
| Send a request, wait for the answer and route the decision | [Send a request and wait for the answer](https://formstep.io/docs/guides/n8n/send-a-request/) | [`formstep-request-wait.json`](examples/formstep-request-wait.json), [`formstep-request-new-form.json`](examples/formstep-request-new-form.json) |
| A manager approves an expense, with the receipt attached | [The expense approval variation](https://formstep.io/docs/guides/n8n/send-a-request/#expense-approval) | [`formstep-expense-approval.json`](examples/formstep-expense-approval.json) |
| A customer confirms a loan application, with the failures handled | [The loan application, tested](docs/loan-failure-paths.md) | [`formstep-loan-failure-paths.json`](examples/formstep-loan-failure-paths.json) |
| The same loan application with the Formstep Trigger and with a Wait node, side by side | [Formstep Trigger or Wait node](docs/loan-wait-or-trigger.md) | [`formstep-loan-wait-or-trigger.json`](examples/formstep-loan-wait-or-trigger.json) |
| Start a workflow when a request ends or someone submits a form's public link | [Start a workflow from a Formstep event](https://formstep.io/docs/guides/n8n/public-link-submissions/) | [`formstep-submission.json`](examples/formstep-submission.json) |
| AI reads an invoice PDF, the supplier confirms or corrects it | [Read a PDF with AI, then get it confirmed](https://formstep.io/docs/guides/n8n/read-a-pdf-with-ai/) | [`formstep-invoice-ai-confirm.json`](examples/formstep-invoice-ai-confirm.json) |
| Ask for the documents each case needs, then file every upload | [Collect the documents each case needs](https://formstep.io/docs/guides/n8n/collect-documents/) | [`formstep-claim-documents.json`](examples/formstep-claim-documents.json) |
| A claim email becomes a checked set of documents, with the failures handled | [Insurance claims, from the email to a complete file](docs/insurance-claims.md) | [`formstep-insurance-claims.json`](examples/formstep-insurance-claims.json) |
| An AI agent sends, checks and chases requests | [Let an AI agent send requests](https://formstep.io/docs/guides/n8n/ai-agent-tool/) | [`formstep-ai-agent-onboarding.json`](examples/formstep-ai-agent-onboarding.json) |

To import one, create a workflow, open the menu with three dots next to its name, pick **Import JSON** and choose the file. Then pick your credential and your form. The first loan example and the claim documents example need no form: the workflow builds it. The examples create test requests, so a first run emails nobody. Two examples are exceptions, because test requests never start a trigger. The Formstep Trigger half of the side-by-side loan example sends a real request, but emails nobody. The insurance claims example sends a real request too, and emails the link to the address on the policy and a report to your team: use your own addresses for a first run.

## Install

n8n has verified the node, so it runs on n8n Cloud and on self-hosted n8n. The instance owner or an admin opens the nodes panel, searches for **Formstep** and selects **Install**. On self-hosted n8n you can also open **Settings › Community Nodes**, select **Install** and enter `n8n-nodes-formstep`.

On n8n Cloud that is all. A self-hosted n8n must be reachable by Formstep over HTTPS: set `WEBHOOK_URL` and `N8N_EDITOR_BASE_URL` to its public address. If the node does not show up as an AI agent tool on an older self-hosted n8n, start n8n with `N8N_COMMUNITY_PACKAGES_ALLOW_TOOL_USAGE=true`. See [Install the Formstep node in n8n](https://formstep.io/docs/guides/n8n/install-the-node/).

## Connect

A credential connects the nodes to one Formstep workspace:

- **API Key**, the default, works on n8n Cloud and self-hosted n8n. In Formstep, open **API Keys**, select **Create token**, set **Expiration** to **No expiration** and copy the key. In n8n, create a **Formstep API** credential and paste it. A key reaches one workspace. A key created with 30 or 90 days stops working on that date.
- **OAuth2** works on self-hosted n8n only. Create a **Formstep OAuth2 API** credential, select **Connect my account**, sign in to Formstep and pick the workspace n8n may use. n8n registers itself with Formstep, and the connection refreshes itself while you use it at least once every 30 days.

Nodes saved before version 0.14.0 keep their OAuth2 credential. See [Connect Formstep to n8n](https://formstep.io/docs/guides/n8n/connect/).

## Nodes

**Formstep** works on requests. A request asks one recipient to complete a form; the node is also usable as an AI agent tool.

| Operation | What it does |
| --- | --- |
| **Create** | Sends a request for a published form, or for a new form built from blocks in the same call. Prefills and locks fields, fills hidden context fields, attaches documents, emails the link, sets reminders and an expiry. **Wait for the Outcome** pauses the workflow until the recipient answers. |
| **Get** | Reads one request: status, outcome and, once completed, the answers. |
| **Get Many** | Lists the requests of a form or the workspace, filtered by status, outcome or External ID. |
| **Cancel** | Withdraws a pending request, with a reason. |
| **Remind** | Emails the recipient a reminder now. |
| **Replay Callback** | Sends the callback of a finished request again. |

**Formstep Trigger** starts a workflow on an event of one form: **Request Completed**, **Request Expired**, **Request Canceled**, and **Public Link Submission Created**, **Updated** or **Abandoned**. It registers its webhook with Formstep when you publish the workflow, removes it when you unpublish, and checks the `X-Formstep-Signature` of every delivery.

## Good to know

- **Test Mode** on Create sends nothing and keeps the request out of your lists. The request still opens and completes, and its callback still resumes a waiting workflow; request triggers ignore it.
- **External ID** is also the request's idempotency key: the same External ID and values within 30 days return the first request with `deduplicated: true` instead of a second one. With **Wait for the Outcome** on, every execution has its own callback, so a repeated External ID fails; add `{{ $execution.id }}`. Get Many matches an External ID exactly.
- **Wait for the Outcome** needs a Wait node right after Create, set to **On Webhook Call** with **HTTP Method** POST. n8n starts a Wait node at GET, and at GET it never resumes.
- Answers arrive under their field keys, as `{{ $json.data.answers.company_name }}` in a trigger and `{{ $json.body.data.answers.company_name }}` after a Wait node, with the readable text under `display`. The outcome of a Decision question is `data.request.outcome`: `approve`, `changes` or `decline`. See the [webhooks reference](https://formstep.io/docs/developers/webhooks-reference/).
- **Output** on Get, Get Many, Cancel and Remind sets how much of the request comes back. **Simplified**, the default, returns at most ten fields with ISO 8601 dates, **Raw** the whole request with Unix-millisecond dates, and **Selected Fields** the request ID and the fields you pick, which keeps an AI agent's context small. Nodes saved with version 3 or 4 keep **Simplify** on Get and Get Many, and return the whole request from Cancel and Remind.
- A failed call stops the node with the Formstep code and message, such as `VALIDATION_ERROR: "email" is not a valid email address`, with the reason and the field in the description. With **Continue on Fail**, the same text is in the item's `error`.
- Workflows saved with an older node version keep working unchanged. New Formstep nodes are version 5, which adds **Output**, and new triggers version 1.2, which picks the form from a searchable list or by ID.

## Resources

- [n8n guides](https://formstep.io/docs/guides/overview/#n8n) and the [Formstep node reference](https://formstep.io/docs/guides/n8n/reference/): every option, output and fix
- [Creating requests](https://formstep.io/docs/requests/creating-requests/): prefill, locked fields, context, documents, test mode
- [Create a form and a request in one call](https://formstep.io/docs/developers/inline-forms/): every block of a new form
- [Field keys](https://formstep.io/docs/requests/field-keys/) and the [REST API](https://formstep.io/docs/developers/rest-api/)

## Changelog and development

What changed in each version is in the [changelog](CHANGELOG.md). To build, test, run the node locally against Formstep or release a version, see [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE.md)
