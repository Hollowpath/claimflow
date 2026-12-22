# Documentation

The [project README](../README.md) is the short tour, including the five-minute demo. This index groups everything else by what it is for. Pages under **current guides** describe the application as it is now; **engineering evidence** records what was checked, when, and how; **operations** covers the AWS deployment and its manual verification.

ClaimFlow is a portfolio project that holds only fabricated data. Dated records are kept as written, and where a later record supersedes an earlier one the page says so.

## Current guides

| Page                                                          | Read it for                                                                                                                    |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| [Local development](local-development.md)                     | Running the app locally from a fresh clone, the sample-user and demo modes, local data, and the browser test                   |
| [Domain model](domain-model.md)                               | Claim statuses and transitions, roles, categories, receipts, and the append-only history                                       |
| [API guide](api.md) and [OpenAPI specification](openapi.yaml) | The HTTP API: routes, authentication, idempotency keys, error shape, and the machine-readable contract that a test keeps exact |
| [Security policy](../SECURITY.md)                             | How to report a vulnerability, and the supported scope                                                                         |
| [Third-party notices](../THIRD_PARTY_NOTICES.txt)             | Licenses of the packages bundled into the web and Lambda artifacts                                                             |

## Engineering evidence

| Page                                                   | Read it for                                                                                                                                                                                                                                                |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Testing](testing.md)                                  | What each test layer proves and does not prove, the risk matrix, the local end-to-end steps, and the manual AWS browser verification                                                                                                                       |
| [Repository security and CI](repository-security.md)   | The automated checks, the GitHub security settings, CodeQL and the resolution of alert #1, and the resolved low-severity `minimatch` advisory                                                                                                              |
| [Portfolio readiness record](engineering-readiness.md) | Current status, verified deployment, and remaining limitations first, then dated evidence (including the 22 December 2026 Dependency Review, axe, and `aws-cdk-lib` upgrade record), provenance review, the CSRF assessment, and triggers for further work |

## Operations (AWS deployment)

| Page                                                                                              | Read it for                                                                                                                       |
| ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| [AWS architecture](aws-architecture.md)                                                           | The deployed design: DynamoDB keys, transactions, idempotency, receipts, the outbox, identity, and deferred options               |
| [Verified deployed state](aws-architecture.md#verified-deployed-state)                            | What was manually observed on the deployed environment, with dates and limits                                                     |
| [Infrastructure README](../infrastructure/README.md)                                              | The CDK commands, the resource inventory, data and identity, storage and hosting, event delivery, and the hosted sign-in branding |
| [Deployment and operations evidence](engineering-readiness.md#deployment-and-operations-evidence) | Dated deployment checks, alarms, and what remains unverified                                                                      |

Deployments are manual and are made by the owner; nothing in this repository deploys automatically.
