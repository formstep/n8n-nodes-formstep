# Insurance claims, from the email to a complete file

[`formstep-insurance-claims.json`](../examples/formstep-insurance-claims.json) starts with a customer's email about a claim. AI reads it, Google Sheets finds the policy, and Formstep asks the customer for exactly the documents that claim needs. AI checks each upload. Days later the files go to Google Drive, and your team gets one email: the claim is complete, or it needs a person and why.

[Watch the video](https://youtu.be/pvgLaxe098Y) (under six minutes): it goes through the workflow node by node, then shows four cases. For the film, Gmail, Google Sheets, Google Drive and Claude were stand-ins on our computer. The tests below used the real ones.

![The workflow on n8n: the first row asks the customer, the second row starts when Formstep answers](images/insurance-claims.png)

For a small version without Gmail, Google or an AI model in n8n, start with [`formstep-claim-documents.json`](../examples/formstep-claim-documents.json).

## How it works

There are two rows, and neither waits for the other.

- **The first row ends once the customer is asked.** It reads the email, looks up the policy, adds a row to the sheet, makes a folder in Drive and sends the request.
- **The second row starts when the request ends.** There is one **Formstep Trigger** for each way it can end: **Documents arrived**, **No answer in time** and **Request canceled**. The claim's details travel with the request as metadata, so the new run knows which claim it is about.

## When something goes wrong

- **The email comes from another address.** The form always goes to the address on the policy, never to whoever wrote the email.
- **The policy is unknown, the email is unclear, or the claim is already open.** Nothing goes to the customer. Your team gets the email with the reason.
- **A file is the wrong one.** The AI flags it, and the customer is asked once more, for that file only. If the second copy is flagged too, a person takes over.
- **Nobody answers.** On Formstep Pro and Business, the customer is reminded after 2 and 4 days. The request closes after 10 days, and your team hears what is missing.
- **A file cannot be saved to Drive.** The team's email lists it with its link in Formstep.
- **Formstep refuses the request.** The row says **needs a person**, and your team gets Formstep's message.
- **The run stops for another reason.** **A run stopped** emails your team a link to it.

## Set it up

1. Import the workflow, then pick your Gmail, Google Sheets, Google Drive, Anthropic and Formstep credentials.
2. Open the [form template](https://form.formstep.io/template/d62b7bfc-f313-40c6-a1e1-03a624d0295d), select **Use this template** and publish your copy. Pick it in **Documents arrived**. The other Formstep nodes use the same one. The blue note on the canvas says how to build the form by hand instead.
3. Make a Google Sheet with two tabs:
   - **Policies**: `policy_number`, `customer_name`, `email`, `address`
   - **Claims**: `claim_id`, `policy_number`, `claim_type`, `customer_name`, `customer_email`, `what_happened`, `status`, `notes`, `folder`, `updated_at`
4. Add policy 4471 with your own email address, so that the sample email reaches you.
5. Fill in **Settings**: your team's email, the sheet's URL, the Drive folder's URL and your Formstep plan.
6. On self-hosted n8n, set `WEBHOOK_URL` to a public HTTPS address.
7. Publish the workflow, then run it from **Try it with a sample email**. To test without your inbox, deactivate **New claim email** before you publish.

This example sends a real request, because test requests never start a trigger. It counts toward your Formstep plan, and the link goes to the address on policy 4471.

![The form a customer gets, with what happened already filled in](images/insurance-claims-form.jpg)

## Free or Pro

`formstep_plan` in **Settings** starts at `free`. Gmail then sends the link, there are no reminders and no second request, and every file is marked for checking by hand. On Pro or Business, set it to `pro` and accept the AI terms in Formstep. Formstep then sends the invitation and the reminders, and the AI checks use your AI credits.

## What we tested

Run on 30 December 2026 on n8n Cloud 3.7.8 with version 0.15.1 of the node, with real Gmail, Google Sheets, Google Drive, Claude and Formstep accounts. Made-up emails took the place of the inbox, eleven of them in one run. For the expiry, the ten days were shortened to three minutes. We changed notes and pictures on the canvas after these runs. The nodes stayed the same.

| Case | Where it ended |
| --- | --- |
| Every file is right | The row says **complete**, and the team gets the email |
| The repair estimate is for another address, then the right one arrives | One more request, for the estimate only. Then **complete** |
| The second copy is wrong too | **needs a person**: "flagged twice", with the AI's reason |
| Nobody answers | **needs a person**: "No answer before the deadline", with the missing documents |
| A file is flagged, and the second request is canceled | **needs a person**: "The request was canceled", with the missing document |
| Formstep refuses the first request, because the email address is not valid | **needs a person**, and the team gets Formstep's message |
| Formstep refuses the second request | **needs a person**, and the team's email says to ask by hand |
| The Drive folder does not exist | The team's email lists each file with its link |
| One download fails, and the row cannot be updated | The team's email has the file's link and says that the row was not updated |
| The policy is not in the sheet | An email to the team. Nothing goes to the customer |
| The email is not about a claim | The same |
| Two emails about the same claim in one run | The first starts the claim, the second goes to the team |
| `formstep_plan` is `free` | Gmail sent the link |

**Not tested:** the Gmail trigger itself, **A run stopped**, and a real Formstep Free account. We ran the `free` setting on a Pro account.

## Keep in mind

- **One form, one workflow.** Every published workflow whose trigger listens to a form gets that form's events. Give a test copy of the workflow its own copy of the form.
- **Publish first.** The triggers only listen while the workflow is published.
- **A claim counts as open until its status is `closed`.** Until someone sets that in the sheet, a new email about the same policy and type of claim goes to your team.
- **For a new type of claim**, add its file questions to the form, with the same rule as the others, and a list to `checklists` in **Settings**.
