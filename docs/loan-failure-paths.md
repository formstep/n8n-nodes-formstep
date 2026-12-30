# The loan application, tested

[`formstep-loan-failure-paths.json`](../examples/formstep-loan-failure-paths.json) asks a loan applicant to confirm their employer and income, waits for the answer, and ends in one of two places: **Update the CRM** or **Follow-up queue**. The applicant is made up, and Test Mode is on, so no invitation goes out.

![The finished run on n8n: Ask the applicant, Wait for the applicant, Read the request from Formstep, Safe to use?, and one item leaving to Update the CRM](images/loan-happy-path.png)

To see the same application done with the **Formstep Trigger** instead, read [Formstep Trigger or Wait node](loan-wait-or-trigger.md).

## How it protects your data

- **Each run has its own resume URL.** With **Wait for the Outcome** on, **Ask the applicant** passes `$execution.resumeUrl` to Formstep, so you don't have to. Formstep leaves it out of the callback and of what **Get** returns. People in your Formstep workspace can see it on the request's page.
- **The callback only wakes the run.** Formstep signs every callback, but n8n's Wait node does not check the signature. So after the Wait node, the workflow reads the request from Formstep with your credential, by the ID that **Ask the applicant** returned. Nothing from the callback's body reaches the CRM.
- **Safe to use?** lets a request through only when it is completed, its request ID and External ID are the ones this run created, and every required answer is there.
- **A form that cannot be made does not stop the run.** **Ask the applicant** tries three times. If Formstep still refuses, its error output leads to **Follow-up queue** with Formstep's message.
- **The request expires before the run stops waiting**: 7 days against 8. In that order nobody can answer after the run has moved on.

## What we tested

Run on 30 December 2026 on self-hosted n8n 2.48.8 (Docker, SQLite) with version 0.15.1 of the node. The times were shortened for the runs marked with a star. The cases marked with a C also ran on n8n Cloud.

We added the error output of **Ask the applicant** later that day. The cases marked with a dagger (†) ran before that, and the nodes they go through did not change.

| Case | What happened | Where it ended |
| --- | --- | --- |
| The applicant answers (C) | The run resumed about a second later | Update the CRM |
| They submit from two tabs at once (C) | One was accepted, the other said "You have already submitted". One callback was sent | Update the CRM, once |
| They never answer * (C) | The request expired and woke the run. Formstep checks for expired requests every few minutes | Follow-up queue: "No answer before the deadline." |
| n8n restarts while the run waits, then they answer | The run resumed as usual | Update the CRM |
| They answer while n8n is down † | The callback failed. Formstep sent it again, and it arrived three minutes after n8n was back | Update the CRM |
| The callback never gets through * † | The run stopped waiting at its limit, read the request and found the answers | Update the CRM |
| They answer after the run stopped waiting * † | n8n refused the callback with a 409. Formstep does not retry a 409. The answers stay in Formstep | Follow-up queue: the request is still open |
| Someone calls the resume URL without its token † | n8n answered 401, and the run kept waiting | Still waiting |
| Someone calls the full resume URL with made-up answers † | The run woke, read the request and saw it was still open. The made-up answers were ignored | Follow-up queue |
| The applicant's email address is not valid (C) | Formstep refused the request, so there was no link to send | Follow-up queue, with Formstep's message |
| The form's blocks are broken | Formstep refused the request | Follow-up queue, with Formstep's message |
| All the applicant's details are empty | Formstep refused the request, because the income has to be at least 1 | Follow-up queue, with Formstep's message |
| Formstep cannot find the request when the run reads it back | The read failed | Follow-up queue: "Formstep could not be read. Look the request up by its ID." |

![A run nobody answered: one item leaves Safe to use? to the Follow-up queue](images/loan-no-answer.png)

## Late answers

With the limits in the example, a late answer cannot happen: the link closes first. If you set **Limit Wait Time** shorter than **Expires At**, it can. Formstep then marks the request's callback as failed and emails the workspace owner. The run has already put the request ID in the follow-up queue, so a person can open the request in Formstep, or a workflow can read it with **Get**.

## Retries

Formstep tries a callback up to eight times over about four hours when n8n is unreachable or answers with a 408, a 429 or a 5xx. After that, **Replay Callback** sends it again while the run is still waiting. See [Retries](https://formstep.io/docs/developers/callbacks/#retries).

## Keep in mind

- **Leave the Wait node's Authentication at None.** It offers Basic Auth, Header Auth and JWT, and Formstep sends none of them: it signs the callback instead, in the `X-Formstep-Signature` header. The **Formstep Trigger** checks that signature by itself. After a Wait node, reading the request back does the same job without a signing secret in n8n. If you would rather check it yourself, see [Verify the signature](https://formstep.io/docs/developers/callbacks/#verify).
- **Treat the resume URL as a secret.** Whoever has all of it can wake the run early. They cannot get answers into your CRM, but the run ends in the follow-up queue.
- **Send one applicant per run.** The Wait node holds one resume URL for the whole run, so with several applicants in one run the first answer would wake it for all of them.
- **Update your CRM by application ID**, so that running a workflow again changes the same record instead of adding a second one.
