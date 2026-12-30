# Formstep Trigger or Wait node

There are two ways to ask a customer something in n8n and carry on when they answer. [`formstep-loan-wait-or-trigger.json`](../examples/formstep-loan-wait-or-trigger.json) has both on one canvas. One click sends the same made-up loan application each way, and each way ends in one of two places: your CRM or a follow-up queue. If Way 1 cannot make the link at all, it stops at **Link not sent**, where you add your own alert.

[Watch the video](https://youtu.be/x5_tyAXFacs) (under four minutes): it goes through the workflow node by node, then shows three cases.

![The workflow on n8n: Way 1 with the Formstep Trigger on top, Way 2 with the Wait node below it](images/loan-wait-or-trigger.png)

## Which one?

| | Formstep Trigger | Wait node |
| --- | --- | --- |
| After the link is sent | n8n is done | The run pauses |
| When the request ends | A new run starts | The same run goes on |
| Several applicants in one run | Each answer starts its own run | Only the first answer wakes the run |
| Requests sent from outside this workflow | They start it too, if they use the same form | They don't |
| Formstep's signature | The trigger checks it | The Wait node can't check it, so the workflow reads the answers from Formstep |
| Data from before the request | Send what you need along, here in the hidden field `application_id` | Still in the run |
| The form | A saved, published form | Saved, or written in the node |
| Test requests | They never start a trigger | They work |

Use the **Formstep Trigger** for many requests, or when requests also come from other places. Use the **Wait node** for one applicant and one flow that you read from start to end.

## Set it up

1. Import the workflow, then select your Formstep credential in all six Formstep nodes.
2. Open the [form template](https://form.formstep.io/template/393c9d29-7450-4b6f-be91-9709c09ff10f), select **Use this template** and publish your copy. Select it in **Send the link** and in the three triggers. Way 2 needs no saved form.
3. On self-hosted n8n, set `WEBHOOK_URL` to a public HTTPS address.
4. Publish the workflow, so that the triggers listen. Then run it from **When clicking ‘Execute workflow’** and answer both links.

To build the form yourself, add the fields `employer` (text), `monthly_income` (number) and `confirmed` (switch), and the hidden fields `first_name` and `application_id`.

Way 1 sends a real request, because test requests never start a trigger. It counts toward your plan, but nobody gets an email.

## What we tested

Run on 30 December 2026 on self-hosted n8n 2.48.8 (Docker, SQLite) with version 0.15.1 of the node. The side-by-side workflow has not been run on n8n Cloud. For the expiry, the seven days were shortened to one minute. We changed the look of the form, the notes and the layout after some of these runs. The checks and the paths stayed the same.

| Case | Formstep Trigger | Wait node |
| --- | --- | --- |
| The applicant answers | Update the CRM | Update the CRM |
| Nobody answers | Follow-up queue: "No answer before the deadline." | The same |
| The request is canceled | Follow-up queue: "The request was canceled." | The same |
| The email address is not valid | **Link not sent**, with Formstep's message | Follow-up queue, with Formstep's message |
| All the applicant's details are empty | **Link not sent**, with Formstep's message | Follow-up queue, with Formstep's message |
| Two applicants in one run | Two new runs, both in the CRM | The first is in the CRM. n8n refused the second callback with a 409, and that answer is only in Formstep |
| A forged call to the trigger's address, without a signature and with a made-up one | n8n answered 401, and no run started | See [the loan application, tested](loan-failure-paths.md) |
| The applicant answers while Formstep cannot reach n8n | Formstep sent the event again, and it arrived four minutes after n8n could be reached | See [the loan application, tested](loan-failure-paths.md) |

## Keep in mind

- **One form, one workflow.** Every published workflow whose trigger listens to a form gets that form's events. Give a test copy of the workflow its own copy of the form.
- **Publish first.** The triggers only listen while the workflow is published.
- **Each link can be answered once, but every run sends a new link.** Update your CRM by application ID, so that a second answer changes the same record instead of adding another one.
