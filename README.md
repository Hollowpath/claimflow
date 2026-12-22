# ClaimFlow

[![Latest release](https://img.shields.io/github/v/release/Hollowpath/claimflow)](https://github.com/Hollowpath/claimflow/releases/latest)
[![License: MIT](https://img.shields.io/github/license/Hollowpath/claimflow)](LICENSE)
[![XERJ Corpus Hub contributor](https://hub.xerj.org/contributors/Hollowpath/badge.svg)](https://hub.xerj.org/contributors/Hollowpath)

ClaimFlow manages employee expense claims from submission to reimbursement. Employees record expenses and attach receipts, managers review and decide on the claims assigned to them, and finance administrators maintain category policy and mark approved claims as paid. Every accepted change is authorized on the server and recorded in a history whose entries are never edited. Deleting an eligible draft (one that was never submitted) deletes its history with it.

**Live site:** [ClaimFlow on AWS](https://d3vq4pyeoivioy.cloudfront.net) (serverless, `ap-southeast-1`). Sign-in uses Amazon Cognito, and accounts are created by an administrator, so the site is not open to self-registration. **Local development** (`npm run dev`, see [Local development](docs/local-development.md#running)) runs the same application on your machine with selectable sample users and JSON-file storage. With a fresh data directory it starts with no claims, and later runs reuse the existing `.local/` data. The **portfolio demo** (`npm run demo`, below) runs it with three seeded sample claims. Neither needs an AWS account, and both are for development and evaluation only. Sample identities, organizations, claims, and transactions anywhere in this project are fictional. See [AWS deployment](#aws-deployment) for how the two differ.

This is a portfolio project, not a production system: see [Current limitations](#current-limitations) and the [portfolio readiness record](docs/engineering-readiness.md) for what has and has not been verified.

## Five-minute demo (no AWS, no sign-in)

```text
npm ci
npm run demo
```

Open http://localhost:5173 and click **Open Ben Tan's review queue (demo)** (or go straight to http://localhost:5173/demo/review). Then:

1. Open **Harbour Rail**, Aisha's submitted RM 450 train claim, and open its fictional receipt.
2. Click **Start review**, then **Approve** with the comment box empty. Focus moves to the comment field, and nothing is recorded.
3. Write a comment and approve. The **History** section now shows who started the review, who decided, when, and the comment.
4. Use **Signed in as** to switch to **Aisha Rahman** to see her rejected claim (Lantern Kitchen, with the reviewer's comment saying what to fix) and her paid claim (Northgate Office Supply, with the full history through payment). Switch to **Dan Wong** to see all three.

`npm run demo` keeps its data in `.local/demo/`, separate from `npm run dev`, and recreates the three sample claims every time it starts, so each run begins at the same point. It only wipes a folder that it created (marked by a `.claimflow-demo` file) and refuses any other non-empty folder. It uses the same ports as `npm run dev` (3001 and 5173), so stop one before starting the other. The demo user shortcut exists only in local sample-user mode; deployed sign-in through Cognito is unchanged.

A Playwright test drives the manager path at phone width against the real local UI and API, with its own data on ports 3101 and 5174: `npm run test:e2e` (the first run needs `npx playwright install chromium`). CI runs it on pushes to `main`, on pull requests, and on manual runs. It stops with a message if either port is in use. See [Testing](docs/testing.md).

## Screenshots

![Harbour Rail under review as Ben Tan. The amount, receipt tile, decision panel, and audit history are on one screen.](docs/screenshots/claim-under-review.png)

A manager's view of one claim after **Start review**: the merchant, status, and amount lead; the receipt opens from its tile; the decision needs a comment before **Approve** or **Reject**; and the audit history sits below the evidence.

![A paid claim's details and history. The reviewer and the history are outlined.](docs/screenshots/claim-detail-history.png)

The outlined parts show two documented decisions (see the [domain model](docs/domain-model.md)): the **Reviewer** is copied from the employee's profile at each submission, so the claim records who it was routed to; and the **History** is append-only, so every start, decision, and payment stays attributed to who did it and when.

| My claims (Aisha's three demo claims)                       | Manager review queue                                           |
| ----------------------------------------------------------- | -------------------------------------------------------------- |
| ![An employee's claim list](docs/screenshots/my-claims.png) | ![A manager's review queue](docs/screenshots/review-queue.png) |

| Administrator category policy                                                    |
| -------------------------------------------------------------------------------- |
| ![Category limits and receipt thresholds](docs/screenshots/categories-admin.png) |

All screenshots were captured on 6 December 2026 from `npm run demo` (the portfolio demo) in the light theme, with fictional sample users and claims. They are not from the deployed AWS site, and they show the local interface. The Review Desk interface was deployed on 6 December 2026 (see [the testing guide](docs/testing.md#manual-aws-browser-verification)), but these images remain local-demo evidence.

## Engineering highlights

Each decision below links to the tests that keep it true and the document that explains it. [Testing](docs/testing.md) states what each layer does and does not prove.

- **Server-side authorization and an append-only history.** Roles come from the directory, never from the request, and nobody reviews or pays their own claim. Every accepted change records who, when, the status change, and any comment; entries are never edited. Tests: [`authorization.test.ts`](packages/domain/test/authorization.test.ts), [`lifecycle.test.ts`](packages/domain/test/lifecycle.test.ts), [`aws-api.test.ts`](services/api/test/aws-api.test.ts). Documents: [domain model](docs/domain-model.md), [identity and authorization](docs/aws-architecture.md#17-identity-and-authorization).
- **Pure domain layer.** Lifecycle, authorization, policy, and receipt rules live in `packages/domain`, shared by the local and AWS runtimes. Tests: [`packages/domain/test`](packages/domain/test/), [`schemas.test.ts`](packages/contracts/test/schemas.test.ts). Document: [ports and adapters](docs/aws-architecture.md#18-ports-and-adapters).
- **Ports and adapters.** One transport-neutral API handler runs behind `node:http` locally and in Lambda on AWS, and the OpenAPI file is tested against the implemented routes. Tests: [`api-handler.test.ts`](services/api/test/api-handler.test.ts), [`lambda-adapter.test.ts`](services/api/test/lambda-adapter.test.ts), [`openapi.test.ts`](services/api/test/openapi.test.ts). Documents: [API guide](docs/api.md), [OpenAPI specification](docs/openapi.yaml).
- **Consistency.** Optimistic concurrency, idempotent retries, and transactional DynamoDB writes. Tests: [`claim-mutation-coordinator.test.ts`](services/api/test/claim-mutation-coordinator.test.ts), [`dynamodb-transaction.test.ts`](services/api/test/dynamodb-transaction.test.ts), [`dynamodb-idempotency-coordinator.test.ts`](services/api/test/dynamodb-idempotency-coordinator.test.ts). Documents: [transactional write model](docs/aws-architecture.md#8-transactional-write-model), [idempotency](docs/aws-architecture.md#10-idempotency).
- **Receipts checked on the server.** Type, size, file-type detection, and SHA-256 checksums are verified by the server rather than trusted from the client. Tests: [`receipt.test.ts`](packages/domain/test/receipt.test.ts), [`s3-receipt-inspector.test.ts`](services/api/test/s3-receipt-inspector.test.ts). Document: [receipt lifecycle](docs/aws-architecture.md#11-receipt-lifecycle).
- **Event-driven cleanup.** DynamoDB streams, an outbox, EventBridge, and SQS with a dead-letter queue remove receipts and purge draft history asynchronously. Tests: [`outbox-publication.test.ts`](services/api/test/outbox-publication.test.ts), [`cleanup-worker-handler.test.ts`](services/api/test/cleanup-worker-handler.test.ts), [`receipt-janitor-handler.test.ts`](services/api/test/receipt-janitor-handler.test.ts). Documents: [outbox events](docs/aws-architecture.md#15-outbox-events-publication-and-recovery), [deployment evidence](docs/engineering-readiness.md#deployment-and-operations-evidence).
- **Interface.** A responsive Material UI interface with persistent system, light, and dark colour modes, managed keyboard focus, and larger touch targets on coarse-pointer devices. Automated axe checks cover the manager claim detail and validation state; this is not a formal accessibility claim. Tests: [`manager-decision.spec.ts`](e2e/manager-decision.spec.ts), [`shell.test.tsx`](apps/web/test/shell.test.tsx). Document: [local browser evidence](docs/engineering-readiness.md#local-browser-evidence-manager-flow).
- **Infrastructure as code.** The AWS CDK (TypeScript) stack includes 17 CloudWatch alarms; deployments are manual. Tests: [`claimflow-stack.test.ts`](infrastructure/test/claimflow-stack.test.ts) checks the synthesized template, not deployed behavior. Documents: [infrastructure README](infrastructure/README.md), [verified deployed state](docs/aws-architecture.md#verified-deployed-state).
- **Testing and security checks.** Automated tests per layer, and GitHub Actions for checks, build, the browser test, and a production dependency audit, with Dependency Review on pull requests and CodeQL scanning. Documents: [Testing](docs/testing.md), [repository security and CI](docs/repository-security.md).

## Capabilities

- **Claims.** Employees create and edit draft claims, attach PDF, JPEG, or PNG receipts, and submit them for approval. Drafts may be incomplete; every required field and policy rule is checked on submission. A draft that was never submitted can be deleted.
- **Review.** Each claim is routed to the employee's assigned manager, who starts a review and approves or rejects it with a required comment. Nobody can review their own claim.
- **Resubmission.** Rejected claims can be reopened, corrected, and resubmitted, and are re-evaluated against current policy.
- **Payment.** Administrators mark approved claims as paid, but never their own.
- **Policy.** Administrators create categories and set each category's currency, maximum claim amount, receipt threshold, and availability. Unused categories can be deleted; categories in use are deactivated instead.
- **History.** Every accepted change is recorded with who made it, when, the status change, and any comment.
- **Integrity.** Validated lifecycle transitions, optimistic concurrency, idempotent retries, server-side receipt inspection with SHA-256 checksums, paginated lists, and structured API errors.

## Technology

[![Node.js 24](https://img.shields.io/badge/Node.js-24-5fa04e?logo=nodedotjs&logoColor=white)](.nvmrc)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178c6?logo=typescript&logoColor=white)](tsconfig.base.json)
[![React](https://img.shields.io/badge/React-20232a?logo=react&logoColor=61dafb)](apps/web)
[![Material UI](https://img.shields.io/badge/Material_UI-007fff?logo=mui&logoColor=white)](apps/web)
[![AWS CDK](https://img.shields.io/badge/AWS_CDK-ff9900?logo=amazonwebservices&logoColor=white)](infrastructure/README.md)
[![Playwright](https://img.shields.io/badge/Playwright-2ead33?logo=playwright&logoColor=white)](e2e/manager-decision.spec.ts)

A TypeScript monorepo: a React and Material UI web app (`apps/web`), a transport-neutral API (`services/api`), shared domain rules and contracts (`packages`), and an AWS CDK stack (`infrastructure`) with Lambda, DynamoDB, S3, Cognito, EventBridge, and SQS.

## Architecture

```text
apps/web            React 19 + TypeScript + Vite single-page app (depends on contracts only)
packages/domain     Pure business rules: lifecycle, authorization, policy, receipts
packages/contracts  Shared Zod request schemas, response types, error codes
services/api        Application services, port interfaces, local and AWS adapters, HTTP server, Lambda entry points
infrastructure/     AWS CDK application (TypeScript)
docs/               Domain model, API guide, OpenAPI specification, development, testing, AWS architecture, readiness record
```

The API is a transport-neutral TypeScript request handler. Locally it runs behind an HTTP server built on `node:http`; on AWS it runs in a Lambda function behind an API Gateway HTTP API. Application services depend on port interfaces (`ClaimRepository`, `CategoryRepository`, `UserDirectory`, `ReceiptStorage`, `IdempotencyStore`, `Clock`, `IdGenerator`, `Logger`). The local runtime implements them with JSON-file persistence, receipt files on disk, and a fixed directory of sample users. The AWS runtime reuses the domain rules and the shared request pipeline with its own DynamoDB, S3, and Cognito adapters and services, which do not implement every local port (see [the AWS architecture](docs/aws-architecture.md#18-ports-and-adapters)). The domain rules and the API contract are the same in both.

Deployed architecture (simplified; solid arrows are synchronous requests, dashed arrows are asynchronous processing):

```mermaid
flowchart LR
  user([Browser])

  subgraph web["Web delivery"]
    cf["CloudFront"]
    webbkt[("Private web bucket")]
  end
  cognito["Cognito hosted UI"]

  subgraph api["API"]
    gw["HTTP API + JWT authorizer"]
    fn["API Lambda"]
  end

  subgraph data["Data"]
    ddb[("DynamoDB table<br/>and stream")]
    rcpt[("Receipt S3 bucket")]
  end

  subgraph async["Asynchronous processing"]
    pub["Outbox publisher"]
    sweep["Outbox sweeper<br/>every 15 minutes"]
    bus["EventBridge bus"]
    q["Cleanup queue"]
    worker["Cleanup worker"]
    janitor["Receipt janitor"]
  end

  subgraph ops["Operations"]
    alarms["CloudWatch alarms"]
    sns["SNS topic"]
    mail([Email])
  end

  user --> cf --> webbkt
  user --> cognito
  user --> gw --> fn
  fn --> ddb
  fn --> rcpt
  user -->|"presigned upload and download"| rcpt

  ddb -.->|"stream: new outbox events"| pub
  pub -.-> bus
  bus -.->|"internal cleanup events"| q
  q -.-> worker
  worker -.->|"delete receipt objects"| rcpt
  worker -.->|"purge draft history"| ddb
  ddb -.->|"stream: TTL removals"| janitor
  janitor -.->|"delete abandoned uploads"| rcpt
  sweep -.->|"read pending events"| ddb
  sweep -.->|"republish"| bus
  alarms -.-> sns -.-> mail
```

The design, guarantees, and verification limits behind this diagram are in [the AWS architecture](docs/aws-architecture.md#4-architecture-overview).

## Local development

Requires Node.js 24 (see `.nvmrc`).

```text
npm ci
npm run dev
```

Open http://localhost:5173. The web app runs on port 5173 and proxies `/api` to the API on port 3001.

To run the production build as a single process:

```text
npm run build
npm start          # http://localhost:3001 serves the app and the API
```

See [Local development](docs/local-development.md) for configuration, data files, and troubleshooting.

### Development sign-in (local demo mode)

The local development runtime has no passwords. (The AWS deployment uses Cognito instead.) Choose a sample user on the start screen or from the **Signed in as** menu. The API stores the choice in an HMAC-signed, `HttpOnly` session cookie and always loads the user's roles and manager assignment from its own directory; it never trusts identity, roles, or ownership sent by the browser.

Because anyone with access to the app can act as any sample user, this mode is for development and evaluation only and must not be used with real data.

| User         | Roles             | Reviewed by |
| ------------ | ----------------- | ----------- |
| Aisha Rahman | Employee          | Ben Tan     |
| Ravi Kumar   | Employee          | Ben Tan     |
| Ben Tan      | Employee, manager | Chloe Lim   |
| Chloe Lim    | Senior manager    | —           |
| Dan Wong     | Administrator     | —           |

Default categories (MYR): Travel (limit RM 2,000, receipt above RM 200), Meals and entertainment (RM 300, above RM 50), Equipment (RM 5,000, always), and Training and courses (inactive).

### End-to-end workflow

1. As **Aisha**, create a Travel claim for RM 450, attach a receipt, and submit it.
2. As **Ben**, open the review queue, start the review, and approve or reject the claim with a comment.
3. If it was rejected, as **Aisha**, reopen the claim, correct it, and resubmit.
4. As **Dan**, find the approved claim under **All claims** and mark it as paid.

The claim's history shows every step. **Ravi** and **Chloe** cannot see Aisha's claim.

### Local data

Data is stored in `.local/` (ignored by Git): `claimflow.json` for claims, history, categories, and idempotency records, `receipts/` for uploaded files, and `session-secret` for signing session cookies. Data persists across restarts.

To restore the default data, stop the app and run:

```text
npm run reset-data
```

This deletes the claims database and receipts so the default categories are recreated on the next start. It refuses to run while the API is running.

## Verification

[![CI](https://github.com/Hollowpath/claimflow/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Hollowpath/claimflow/actions/workflows/ci.yml?query=branch%3Amain)
[![CodeQL](https://github.com/Hollowpath/claimflow/actions/workflows/dynamic/github-code-scanning/codeql/badge.svg?branch=main)](https://github.com/Hollowpath/claimflow/security/code-scanning)

```text
npm run format:check
npm run typecheck
npm run lint
npm test
npm run test:coverage
npm run build
```

`npm run check` runs formatting, type-checking, lint, and tests together. The CI workflow runs these checks, the production build, the browser test, and a production dependency audit on pushes to `main`, on pull requests, and on manual runs. The GitHub checks and security settings, and the resolution of CodeQL alert #1, are recorded in [Repository security and CI](docs/repository-security.md). A separate Dependency Review workflow checks pull requests for newly introduced vulnerable dependencies (moderate or higher fails), and CodeQL code scanning is enabled in GitHub's default setup. See [Testing](docs/testing.md) for coverage by layer.

## Current limitations

**Product**

- There are no notifications to claimants or reviewers, reporting, exports, or integrations with payroll or accounting systems.
- There is no user administration in the application. In AWS, an administrator creates Cognito users and their roles and manager assignments are DynamoDB profile items; locally they are defined in code (`services/api/src/adapters/local/seed.ts`).

**Local demo mode**

- Sign-in uses selectable sample users with no passwords, so it must never hold real data.
- Persistence is a single JSON file and a local receipt directory, intended for one API process.

**AWS deployment**

- It uses the default CloudFront domain, with no custom domain or WAF.
- The manual browser verifications (below) cover a limited set of flows, and no automated test exercises the deployed environment. The receipt janitor and the scheduled outbox sweeper have not been separately verified against the deployed environment. The classic Cognito sign-in page shows the ClaimFlow wordmark, and the logo rendering and keyboard focus on the Email and Password fields were checked on desktop and at about 390 px width. Its error styling has not been verified. Cognito controls its font and the grey surround, and the page is light-only, with no dark mode.
- Deployments are manual and never run automatically.

## AWS deployment

The AWS deployment is a serverless stack in `ap-southeast-1`, defined as code in `infrastructure/` (AWS CDK) and deployed manually. [The AWS architecture](docs/aws-architecture.md) has the design, and [the infrastructure README](infrastructure/README.md) has the resources, settings, outputs, and publishing steps.

- **Web and API:** the React app is served from a private S3 bucket through CloudFront. It calls an API Gateway HTTP API that invokes the API Lambda function.
- **Authentication:** users sign in on the Cognito hosted UI with the authorization code flow and PKCE. The browser sends the access token, and a JWT authorizer on every route except the health check requires the `openid` scope. Roles and manager assignments come from DynamoDB profiles, never from token claims.
- **Data:** a single DynamoDB table holds claims, history, categories, receipt metadata, outbox events, and idempotency records, written with transactions and optimistic concurrency.
- **Receipts:** the browser uploads directly to S3 with a presigned POST form after the API validates a declaration, then attaches the receipt; downloads use a short-lived presigned URL. Uploaded objects are inspected server-side with SHA-256 checksums.
- **Asynchronous work:** changes write outbox events that a stream-triggered publisher sends to EventBridge. A cleanup worker (through SQS, with a dead-letter queue) deletes replaced or removed receipt objects and purges the history of deleted drafts. A receipt janitor and a scheduled sweeper handle abandoned uploads and unpublished events.
- **Operations:** 17 CloudWatch alarms (API 5xx rate, Lambda errors and throttles, stream iterator age, failure-queue depth, and the age of the oldest pending outbox event, an Embedded Metric Format metric) email an SNS topic on `ALARM` only.
- **Publishing:** `npm run release -w @claimflow/web -- --api-base-url <ApiBaseUrl> --hosted-ui-url <HostedUiBaseUrl> --client-id <WebClientId>` validates the values, builds the app, and writes `dist/config.json`. Uploading to S3 and invalidating CloudFront are manual steps ([publishing instructions](infrastructure/README.md#publishing-the-web-application)). The web app enables Cognito sign-in only when `/config.json` is present; on any host other than `localhost` and `127.0.0.1` a missing or invalid file shows a configuration error rather than the sample-user chooser.

**Verified on 21 October 2026**, in a browser against the deployed environment: the runtime configuration loads; Cognito PKCE sign-in and the callback work; the protected session, claim list, and claim detail requests succeed; receipt upload, download, replacement, and removal work; and the replaced and removed receipts' S3 objects were deleted asynchronously, with all four ClaimFlow queues empty afterwards. That cleanup evidence supports the publisher → EventBridge → cleanup-worker path only. The alarm email subscription was confirmed, and a manual `claimflow-api-errors` ALARM transition delivered an email. This was a manual check of those flows only, not an automated test; the dated evidence and its limits are in [the testing guide](docs/testing.md#manual-aws-browser-verification) and [the AWS architecture](docs/aws-architecture.md#verified-deployed-state).

**Verified on 14 November 2026**, manually, in a browser against the deployed site, using fictional data, in three stages. (1) Before PR #18, on the deployed redesign build: a claim went through rejection, resubmission, approval, and payment, and category and receipt workflows were exercised in the interface. (2) After PR #18, on the final `v1.1.0` bundle at commit `5d7b8ed`: the Employee, Manager, and Administrator accounts showed the expected identity, navigation, and landing page, theme switching visibly changed the palette and persisted across reloads, and there were no console errors. (3) After PR #19, with the Cognito classic hosted-UI branding deployed: the branded desktop sign-in returned through the callback to an Employee session with My claims loaded. The full lifecycle was not rerun on the final bundle. These checks do not supersede the 21 October evidence above, and they are recorded with their limits in [the testing guide](docs/testing.md#manual-aws-browser-verification) and [the AWS architecture](docs/aws-architecture.md#verified-deployed-state).

The AWS adapters and services are also covered by automated tests that use fake AWS dependencies; those tests do not exercise real AWS.

## Documentation

The [documentation index](docs/README.md) groups every page below by purpose.

- [Domain model](docs/domain-model.md)
- [API guide](docs/api.md) and [OpenAPI specification](docs/openapi.yaml)
- [Local development](docs/local-development.md)
- [AWS architecture](docs/aws-architecture.md) and [infrastructure README](infrastructure/README.md)
- [Testing](docs/testing.md) and [repository security and CI](docs/repository-security.md)
- [Portfolio readiness record](docs/engineering-readiness.md) and [security policy](SECURITY.md)
- [Third-party notices](THIRD_PARTY_NOTICES.txt)

## License

ClaimFlow is released under the [MIT License](LICENSE). The copyright and license notices of the third-party packages included in the distributed web and Lambda bundles are in [THIRD_PARTY_NOTICES.txt](THIRD_PARTY_NOTICES.txt); a copy is added automatically to every web build (`dist/THIRD_PARTY_NOTICES.txt`) and to every bundled Lambda asset. Publishing is a separate manual step: the [readiness record](docs/engineering-readiness.md#publication-state-22-october-2026) documents that the web files were republished with the notice on 22 October 2026 and that it is publicly served, and a later build reaches the deployed site only when it is published the same way.
