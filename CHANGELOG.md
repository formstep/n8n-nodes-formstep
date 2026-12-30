# Changelog

All notable changes to this project will be documented here.

## Unreleased

Brings the node's help text in line with the n8n guides, checked on n8n Cloud. No change to what either node does.

- **Wait for the Outcome** says to set the Wait node's **HTTP Method** to POST. n8n starts a Wait node at GET, and at GET it never resumes.
- **External ID** says that the same External ID and values within 30 days return the first request, and that with Wait for the Outcome on it must be new for every run, such as by adding the execution ID. The Get Many filter says it matches exactly.
- Documentation links point at `formstep.io/docs` instead of `docs.formstep.io`, which redirects there.
- The claim documents example notes that its save-to-disk node works on self-hosted n8n only.
- The invoice example's no-answer node is now **No answer: hand it to a person**, with a task for your team instead of a message to the supplier: Formstep reminds the supplier while the request is open, and the branch runs only once it has ended.
- New example, **Loan application: the happy path and the failures**: it reads the answers back from Formstep before using them, and sends a request that could not be made, that nobody answered, or that is still open when the run stops waiting, to a follow-up queue. [What was tested](docs/loan-failure-paths.md) lists each case and its result.
- New example, **Loan application: Formstep Trigger or Wait node**: one click sends the same application both ways on one canvas, so you can compare them. It links to a form template you can copy. [Formstep Trigger or Wait node](docs/loan-wait-or-trigger.md) says which one suits what, and what was tested.
- New example, **Collect and check insurance claim documents**: a claim email starts it, Formstep asks for the documents that claim needs, and the **Formstep Trigger** carries on when the customer answers. It asks once more for a file the AI flagged, and hands the rest to a person with the reason. It links to a form template you can copy. [Insurance claims, from the email to a complete file](docs/insurance-claims.md) lists what was tested.
- The README follows the new guides: the core guide first, import with **Import JSON**, and no n8n version claims.

## 0.15.1 - 2026-12-14

Answers n8n's verification review. No change to what either node does.

- The codex files name each node the way n8n reads it, package name and node name joined by a dot: `n8n-nodes-formstep.formstep` and `n8n-nodes-formstep.formstepTrigger`. Their `nodeVersion` is the node's default version: `5.0` for Formstep and `1.2` for Formstep Trigger.
- The **Formstep API** credential and the README name the page where you create a key **API Keys**, as Formstep calls it now, instead of **OAuth and API Keys**.

## 0.15.0 - 2026-11-04

Prepares the node for verification by n8n, against its [verification](https://docs.n8n.io/connect/create-nodes/build-your-node/reference/verification-guidelines/) and [UX](https://docs.n8n.io/connect/create-nodes/build-your-node/reference/ux-guidelines/) guidelines. Workflows saved with an older node version keep working unchanged.

- **Formstep node version 5**, the default for new nodes, replaces **Simplify** with **Output** on **Get**, **Get Many**, **Cancel** and **Remind**, the operations that answer with a whole request. **Simplified**, the default, returns the same ten fields Simplify did; **Raw** returns the whole request; **Selected Fields** returns the request ID and the fields you pick, so an AI agent gets only what it needs. On version 5, Cancel and Remind return the simplified request instead of the whole one unless you set Output to Raw.
- **Formstep Trigger version 1.2**, the default for new triggers, picks the form with a resource locator: a searchable list, or by ID.
- The **Form** resource locator calls its ID mode **By ID**, like the **Request** one.
- Errors name the parameter by its display name, say in their description how to go on, and no longer say "Formstep API error". `VALIDATION_ERROR` and the other Formstep codes are unchanged, so workflows that match them keep working.
- Operation descriptions name the request, placeholders start with "e.g.", and descriptions put parameter names in single quotes.
- The example workflows use Formstep node version 5 and trigger version 1.2.
- The README no longer says an AI agent tool needs `N8N_COMMUNITY_PACKAGES_ALLOW_TOOL_USAGE`: n8n 2.46 offers the node as a tool without it.

## 0.14.2 - 2026-11-01

- The package description ends on the landing page's new headline, "Request information without the back-and-forth." No code change.

## 0.14.1 - 2026-11-01

- The package description, README and node description speak to anyone who collects information from people, not only businesses asking customers: "Collect structured data without the chasing." The keyword `customer-in-the-loop` is now `data-collection`.
- The two example workflows that said "Ask a customer" are named "Ask someone and wait for the outcome" and "Ask someone with a form built in the request, and wait for the outcome". No code change.

## 0.14.0 - 2026-10-31

- **API key authentication.** A new **Formstep API** credential takes an API key from **OAuth and API Keys** in Formstep. It works on n8n Cloud, where n8n does not support the OAuth2 credential's dynamic client registration for community nodes, as well as on self-hosted n8n.
- Both nodes have an **Authentication** choice: **API Key** or **OAuth2**. New Formstep nodes are version 4 and new triggers version 1.1, and they default to **API Key**. Nodes saved with an earlier version default to **OAuth2** and keep their credential.
- The example workflows use Formstep node version 4 and trigger version 1.1.
- Create the key in Formstep with **Expiration** set to **No expiration**, so workflows keep running. A key made with 30 or 90 days stops working on that date.

## 0.13.0 - 2026-10-24

- **Formstep node version 3**, the default for new nodes, adds **Simplify** to **Get** and **Get Many**, on by default. A request comes back as ten fields: `id`, `status`, `outcome`, `externalId`, `formId`, `recipientEmail`, `answers` (Get only, once completed), and `createdAt`, `expiresAt` and `completedAt` as ISO 8601 strings instead of Unix milliseconds. It keeps an AI agent's context small when the node runs as a tool. Turn Simplify off for the whole request. Nodes saved with version 1 or 2 return the whole request as before.
- When n8n has no public HTTPS address, **Execute step** and **Publish** on the trigger, and **Create** with **Wait for the Outcome**, now stop before calling Formstep with a message that names the URL n8n handed out and the setting to change (`WEBHOOK_URL`, `N8N_EDITOR_BASE_URL`), instead of Formstep's `VALIDATION_ERROR: targetUrl must use https`.
- The **Documents Block** picker lists **Automatic**, the default: the form's only Documents block. n8n showed the empty default as an unselected field with a warning.
- The **Fields** mapper names a hidden field once (`reference · context`) instead of `reference (reference) · context`.
- Four new example workflows, each with a guide on docs.formstep.io: `formstep-expense-approval.json` (a manager approves an expense with the receipt attached), `formstep-invoice-ai-confirm.json` (AI reads an invoice PDF and the supplier confirms it), `formstep-claim-documents.json` (a form built from a checklist, every upload filed) and `formstep-ai-agent-onboarding.json` (an AI Agent with Formstep tools). Every example now uses node version 3, creates test requests and uses example.com addresses.
- The README is shorter and links to the guides; building, local testing and releasing moved to `CONTRIBUTING.md`.
- `@n8n/node-cli` 0.54 and Vitest 5.0.5. The package still has no runtime dependency.

## 0.12.1 - 2026-10-16

The example workflow `examples/formstep-request-new-form.json` and its README section, listed under 0.12.0 below, shipped in this version. No code change.

## 0.12.0 - 2026-10-16

- **Create** on node version 2 takes a new **Form Source** parameter. **Published Form**, the default, works as before. **New Form** sends the form's definition in place of a form ID: a **Form Name**, **Form Blocks** as a JSON array, and under **Form Options** a logo, cover, emoji, form language, theme, settings and translations. Formstep builds the form, publishes it and creates the request in one call, and the same definition again reuses that form. **Prefill** and **Context** are JSON objects keyed by block key, and **Read-Only Field Keys** a comma-separated list. The response adds the new form's `form` summary with its field keys. Needs a Formstep backend whose inline forms carry their own brand (`logo`, `cover`, `emoji`) and take no `baseline`.
- New example workflow `examples/formstep-request-new-form.json`: a request with a form built from blocks, greeted by name through **Context**, that waits for the outcome and reads the answers.
- Node version 2 shows **Fields**, **Read-Only Fields** and **Documents** only with **Published Form**. Saved workflows keep their values, and version 1 nodes are unchanged.

## 0.11.1 - 2026-10-08

The first version published from GitHub Actions through npm trusted publishing, with provenance. 0.11.0 was published by hand, because npm accepts a trusted publisher only for a package that already exists. No code change: workflows keep working unchanged.

## 0.11.0 - 2026-10-08

formbase is now Formstep, and this package is `n8n-nodes-formstep`. It is a new package on npm, not a new version of `n8n-nodes-formbase`, which is removed from npm. Earlier entries below describe releases of `n8n-nodes-formbase` under the new name.

- **Breaking:** the node, the trigger and the credential have new types: `n8n-nodes-formstep.formstep`, `n8n-nodes-formstep.formstepTrigger` and `formstepOAuth2Api`, in place of `n8n-nodes-formbase.formbase`, `n8n-nodes-formbase.formbaseTrigger` and `formbaseOAuth2Api`. n8n does not carry a workflow over to a new type, so an existing workflow needs the nodes added again: install `n8n-nodes-formstep`, create a **Formstep OAuth2 API** credential, put a **Formstep** or **Formstep Trigger** node in place of each old one, and publish the workflow again. The trigger registers its webhook under the path `formstep` instead of `formbase`.
- **Breaking:** Formstep signs and labels deliveries with `X-Formstep-Signature`, `X-Formstep-Event-Id` and `X-Formstep-Event-Type` instead of `X-formbase-Signature`, `X-formbase-Event-Id` and `X-formbase-Event-Type`, and no longer sends the old names. The trigger verifies `X-Formstep-Signature`. A workflow that reads the event ID or type from the headers, such as one behind a Wait node, reads the new names.
- The credential connects to `https://api.formstep.io/api/v1` instead of `https://api.formbase.so/api/v1`, and the documentation links in the credential and both nodes point at docs.formstep.io.
- The nodes and the credential are named **Formstep**, **Formstep Trigger** and **Formstep OAuth2 API**, with a capital F.
- The example workflows are `examples/formstep-request-wait.json` and `examples/formstep-submission.json`.

## 0.10.2 - 2026-09-28

Wording for n8n 2 and documentation links. Workflows keep working unchanged.

- The Formstep Trigger panel speaks n8n 2: **Execute step** instead of Listen for Test Event, and **Publish** instead of Activate. It also says that Execute step listens for two minutes, and that expired, canceled and abandoned events are checked on the published workflow.
- Documentation links in the credential and both nodes point at the n8n guides in the docs.

## 0.10.1 - 2026-09-27

Copy and defaults for n8n's community node verification. Workflows keep working unchanged.

- The credential's display name takes title case. The brand was spelled in lowercase then, but n8n's verification scanner requires title case and ignores lint exceptions. Existing credentials keep working: only the display name changed.
- Operation actions drop the article, as n8n's UX guidelines ask: **Create request**, **Get request**, **Cancel request**, **Remind request recipient**, **Replay request callback**.
- **Request** on Get, Remind, Cancel and Replay Callback opens on **From List** for a new node. A saved node keeps the mode it was saved with.
- Placeholders start with "e.g.", and descriptions and errors name a parameter in single quotes, such as 'Wait for the Outcome'.

## 0.10.0 - 2026-09-25

- **Formstep node version 2**, the default for new nodes. Workflows saved with version 1 keep their node and parameters unchanged.
  - **Fields** replaces the Prefill and Context lists on Create: pick a form and it lists every field a request can fill in, with its question and field key. A choice question is a dropdown of its options, a number, switch, date or time gets its own input, and context fields are marked. A date is sent as `2026-03-04` whatever the picker or expression produced. **Map Automatically** sends each key of the input item that is a field key of the form and leaves the rest out.
  - **Form** is searchable by name, or takes an ID. **Request** on Get, Remind, Cancel and Replay Callback takes an ID, as before, or lists the workspace's newest requests, labelled by recipient, status and External ID.
  - Create reads a form's field list once per execution, however many items it creates requests for.
- A retried Create with the same External ID and Documents gets the original request back instead of `CONFLICT`, although it uploads its files again: Formstep now counts a document by its bytes for idempotency. Needs a Formstep backend with that rule; the node itself is unchanged.
- Form pickers on both nodes mark a form that is not published yet with "(not published)".
- `examples/formstep-request-wait.json` uses version 2 and the Fields mapper.
- Internal: the node's parameters, operations and pickers move out of `Formstep.node.ts` into `actions/`, `FormFields.ts` and `FormstepMethods.ts`, operations dispatch from one table, and the trigger's event list drives its subtitle. `@n8n/node-cli` 0.49 and Vitest 5; `package-lock.json` is in sync again for `npm ci`, and the stale `pnpm-lock.yaml` is gone.

## 0.9.2 - 2026-09-25

- The README documents booking and payment answers. Since event `apiVersion` `2026-09-24`, a Schedule appointment answer in `data.answers` is an object (`status`, `start`, `end`, `timeZone`, `attendee`, `meetingUrl`, `provider`, `providerBookingId`, `eventTitle`) instead of a sentence, and a Payment question has an answer of its own (`status`, `amount`, `currency`, `amountRefunded`, `receiptUrl`, `paidAt`, `refundedAt`, `disputedAt`, `provider`, `providerPaymentIntentId`). `data.display` keeps one line of text for each. The node passes the event through unchanged, so a workflow reads `{{ $json.data.answers.<field_key>.start }}` without a node change; one that read the booking as text reads `data.display.<field_key>` instead.

## 0.9.1 - 2026-09-24

- The README lists `data.submission.updatedAt` and `data.submission.editCount`, which submission and request events now carry: when the submission was last edited (`null` until the first edit) and how many times (`0` on a fresh submission). They reach a workflow without a node change, since the node passes the event through unchanged.
- An error thrown by one of n8n's own helpers, such as a failed document upload, keeps its HTTP status code. The node recognized n8n errors with `instanceof`, which fails for errors built by n8n's copy of n8n-workflow, so it wrapped them in a new error without the code. It now recognizes them by their shape and rethrows them unchanged. Deactivating a trigger whose subscription Formstep already deleted uses the same check. (#2)

## 0.9.0 - 2026-09-24

- **Documents** on **Create**: attach files from the input item's binary fields to the request. The node reserves each file with `documents.create`, uploads it to the presigned URL, and passes the documents to `requests.create`, which checks their size and sha256. A form with several Documents blocks takes the target block from a picker.
- Errors show the Formstep code and message, such as `CONFLICT: Idempotency key "run-42" was already used for a different request...`, instead of n8n's generic "Bad request - please check your parameters". The description lists the reason, the parameter and the valid keys when Formstep gives them. Before, only an error returned with HTTP 200 was unwrapped; every error from the Formstep API now is.
- The README documents errors, Remind on requests without email delivery, the millisecond timestamps of Get and Get Many, and the `decision` field key behind `outcome`.

## 0.8.0 - 2026-09-23

0.7.0 was never published to npm. 0.8.0 is the first release carrying its changes and the new updated-submission event.

- **Behaviour change:** a workflow on **Public Link Submission Created** no longer runs when a respondent edits a submission they already sent. It now receives `submission.completed` only. To act on edits, add a trigger node on the new **Public Link Submission Updated** event, which subscribes to `submission_updated` and receives `submission.updated`. The form must allow editing after submit. Requests never produce an update event. Needs a Formstep backend that accepts the `submission_updated` subscription event (Formstep issue #229).
- The submission events are named **Public Link Submission Created**, **Public Link Submission Updated** and **Public Link Submission Abandoned** and cover public-link submissions only. A completed request runs **Request Completed** alone and no longer runs a submission trigger on the same form (Formstep ADR 0030, one channel, one event), so a workflow with both triggers runs once per completion, and a submission event never carries `data.request`. A workflow that wants every answer, whichever channel produced it, uses one trigger node on each event.
- Shorter event descriptions.

## 0.6.0 - 2026-09-23

- Add the **Formstep** node with the Request resource: **Create** a request for a form and a recipient with prefilled, read-only and context fields, reminders, expiry, language, metadata, test mode and email delivery; **Get**, **Get Many** (cursor paging across a form or the workspace, with status, outcome, external ID and test filters), **Cancel** with a reason, **Remind**, and **Replay Callback**. Form and field-key pickers load from the credential's workspace. The node is usable as an AI agent tool.
- **Wait for the Outcome** on Create points the request's callback at `{{ $execution.resumeUrl }}`, so a Wait node set to *On Webhook Call* pauses the workflow until the request is completed, expires or is canceled, and resumes it with the event envelope under `$json.body`. Setting a Callback URL of your own at the same time is refused.
- Create sends **External ID** as the request's `idempotencyKey`, so a retried execution gets the same request back instead of creating a second one.
- The trigger offers **Request Completed**, **Request Expired** and **Request Canceled** events next to the submission events, registered and verified the same way. A completed request also runs a Submission Created trigger on the same form.
- Add `examples/formstep-request-wait.json`, the create-wait-branch pattern end to end.

## 0.5.1 - 2026-09-23

- Describe the node in terms of requests: it resumes workflows when a customer completes a request or submits a form.

## 0.5.0 - 2026-09-22

- Read the Formstep event envelope (`id`, `type`, `createdAt`, `apiVersion`, `test`, `data`) that replaced the flat payload. `fields[]` is gone: every answer arrives once in `data.answers` keyed by field key, with the readable text in `data.display`. Event types are `submission.completed`, `submission.updated` and `submission.abandoned`; the PDF link is `data.submission.pdfUrl`.
- Pass the envelope to the workflow unchanged instead of flattening answers into the item. A field key can therefore never collide with `id`, `type` or `test`, and `{{ $json.data.answers.<field_key> }}` reads the same path the Formstep contract documents.
- Carry `data.request` through for a submission that answered a request, and `test` for a test delivery.
- The example workflow maps the new paths.
- Register exactly one subscription per node: activation keeps the subscription it registered last and removes any other n8n subscription for the same webhook URL and event, so a second, unverifiable delivery path never stays open.
- List forms from the workspace the credential is scoped to, across every `forms.list` page, instead of fanning out over workspaces.
- Offer the default event first and idle windows shortest first.

## 0.4.1 - 2026-07-16

- Allow n8n OAuth credentials to refresh expired access tokens automatically.

## 0.4.0 - 2026-07-16

- Require and persist a selectable idle window for abandoned-submission registrations.
- Surface abandoned deliveries as `ABANDON_RESPONSE` instead of `SUBMIT_RESPONSE`.

## 0.3.0 - 2026-07-15

- Sign webhook registrations and reject missing, invalid, or stale delivery signatures.
- Disable unsupported AI-tool exposure for webhook trigger.
- Add importable example workflow.

## 0.2.1 - 2026-07-15

- Replace placeholder node and credential icons with the Formstep brand mark.
- Show human-readable trigger subtitles and event descriptions.
- Add n8n codex metadata for categories and documentation links.

## 0.2.0 - 2026-07-15

- Replace expiring manual API-key credentials with OAuth 2.1 authorization code + PKCE.
- Register each n8n callback automatically through Dynamic Client Registration.
- Refresh access automatically with rotating workspace-scoped refresh tokens.

## 0.1.0 - 2026-07-15

- Add Formstep API token credentials.
- Add completed and abandoned submission triggers.
- Add dynamic workspace and form discovery with pagination.
- Add webhook registration and cleanup for n8n workflow lifecycle events.
- Add Formstep Cloud API support.
