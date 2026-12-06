<p align="center">
  <img src="docs/assets/cloudflareOS.svg" alt="Cloudflare OS" width="480">
</p>

<h1 align="center">Customized for your Company</h1>

<p align="center">
  Deploy a pinned Cloudflare OS release with branding, sign-in, integrations, routes, and upgrades under your control.
</p>

<p align="center">
  <a href="https://developers.cloudflare.com/workers/"><img alt="Cloudflare Workers" src="https://img.shields.io/badge/Cloudflare-Workers-F6821F?logo=cloudflare&logoColor=white"></a>
  <a href="https://nodejs.org/"><img alt="Node.js 24.19+" src="https://img.shields.io/badge/Node.js-24.19+-5FA04E?logo=nodedotjs&logoColor=white"></a>
  <a href="https://pnpm.io/"><img alt="pnpm 11.17" src="https://img.shields.io/badge/pnpm-11.17-F69220?logo=pnpm&logoColor=white"></a>
  <a href="https://www.typescriptlang.org/"><img alt="TypeScript 7" src="https://img.shields.io/badge/TypeScript-7-3178C6?logo=typescript&logoColor=white"></a>
  <a href="https://github.com/cloudflare/cloudflare-os"><img alt="Cloudflare OS upstream" src="https://img.shields.io/badge/upstream-Cloudflare_OS-24292F?logo=github"></a>
</p>

> [!IMPORTANT]
> Cloudflare OS is early-access software. Pin upstream releases, review changes, and verify the trust boundary before every production upgrade.

### Disclaimer

THIS SOFTWARE IS PROVIDED "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES,
INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR
A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE AUTHORS OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT,
INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT
LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR
BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT,
STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE
USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.

For the upstream Cloudflare software, see the [upstream disclaimer](docs/upstream-disclaimer.md) and [license](LICENSE).

## Before you deploy: EU data localization

This deployment uses **EU Regional Services for ingress, EU durable storage for KV and R2, and EU-restricted Durable Objects for workspace and Scheduler state**. These controls do not place every Worker, model or external service in the EU.

[`deployment.jsonc`](deployment.jsonc) configures the app. Set the hostname’s Regional Services policy, certificate key restrictions, account log boundary, and AI Gateway logging and caching separately in Cloudflare. Selecting a custom domain or gateway in the file does not enable those controls.

- **Incoming requests:** Protect the router’s proxied custom hostname with Access and configure [Regional Services](https://developers.cloudflare.com/data-localization/how-to/workers/) for the EU on that hostname. Keep `workers.dev` and preview URLs disabled.
- **TLS private keys:** For EU-only key distribution, upload a custom certificate covering the router hostname and configure [Geo Key Manager](https://developers.cloudflare.com/ssl/edge-certificates/geokey-manager/setup/). This demo does not configure Geo Key Manager.
- **KV and R2 storage:** Create the blueprint, avatar, and Context [KV namespaces](https://developers.cloudflare.com/kv/reference/data-location/) with jurisdiction `eu` and put their IDs in `deployment.jsonc`. Create the [R2 bucket](https://developers.cloudflare.com/r2/reference/data-location/#using-jurisdictions-from-workers) with jurisdiction `eu`, then set both `resources.blueprintContentBucket` and `resources.blueprintContentJurisdiction`. A location hint is not a restriction; KV’s jurisdiction covers durable storage, not cached copies.
- **Workspace data:** Set `resources.durableObjectJurisdiction` to `"eu"` **before first use**. This fork uses [EU subnamespaces](https://developers.cloudflare.com/durable-objects/reference/data-location/) for workspace, user, directory, admin, audit, pending-login, Context Library and Scheduler storage objects. Its [runtime check](scripts/eu-objects/require-eu-object.ts) rejects missing or non-EU jurisdictions. Object IDs can still be logged outside the EU for billing and debugging. Switching jurisdictions does not move or delete previous data; see the [cutover notes](docs/customization.md#storage).
- **Logs:** Configure the account’s [Customer Metadata Boundary](https://developers.cloudflare.com/data-localization/metadata-boundary/) for EU storage of covered logs. For this setup, use an AI Gateway with stored logs and caching off. Check Workers logs, [Logpush](https://developers.cloudflare.com/ai-gateway/observability/logging/logpush/), and OpenTelemetry destinations separately.
- **Private calls:** Native Worker-to-Worker RPC is not covered by hostname Regional Services. [Service-bound Workers](https://developers.cloudflare.com/workers/runtime-apis/bindings/service-bindings/) normally run on the same server, but placement can differ. There is no DLS guarantee that both run in the same data center.
- **Scheduled Tasks:** CFOS uses [Durable Object alarms](https://developers.cloudflare.com/durable-objects/api/alarms/), not Workers Cron Triggers. In the EU profile the Scheduler driver runs in an EU object and its alarm rejects any other jurisdiction. Before enabling Scheduler, test a one-shot delivery to an EU workspace. A model call, external service or other Worker invoked by the callback still needs its own regional assessment.
- **AI and connected services:** Regional Services cannot restrict shared [Workers AI inference](https://developers.cloudflare.com/data-localization/compatibility/#developer-platform) to the EU. Check Browser Run and external connectors separately before sending them data that must stay in-region.

**Verified in the test deployment:** A new workspace and a private Context collection reopened with the EU checks active. A one-shot Scheduler alarm completed and its Gadget stored a receipt with the same schedule ID. Scheduled Tasks is enabled on the tested instance; Web Search remains disabled. This verifies the object and alarm paths, not the location of arbitrary callback destinations.

## Quick start

From a clone of **this fork**, install [Node.js 24.19 or newer](https://nodejs.org/) and [pnpm 11.17](https://pnpm.io/installation), then run:

```sh
git submodule update --init --recursive
pnpm install
```

Set your own account, hostname, Access settings, and storage bindings in [`deployment.jsonc`](deployment.jsonc). Run `pnpm cf-os check` while signed in. Its [KV check](packages/cf-os/src/core/verify-account.ts) checks IDs, not jurisdictions. In the target account, run `cf kv namespaces get <namespace-id>` for each of the three IDs and `cf r2 buckets get <bucket-name> --cf-r2-jurisdiction eu` for the bucket. Confirm each returns `jurisdiction: eu` and the dry-run shows an EU R2 binding before [deploying](#3-validate-and-deploy).

## Overview

This fork's [EU build step](scripts/prepare-eu-objects.mjs) applies the [Durable Object changes](scripts/eu-objects/) to a copy of the pinned [Cloudflare OS](https://github.com/cloudflare/cloudflare-os) sources. The upstream checkout and its ordinary local development server do not include those changes. When updating the core pin, review the patches and repeat the deployed workspace and alarm tests.

| Control | What you own |
| --- | --- |
| Branding | Site name, logo, and accent color, changed in [`/admin`](docs/customization.md#branding) without a deploy |
| Identity | The sign-in method and administrator allowlist; this starter deploys [Cloudflare Access](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/self-hosted-public-app/) mode |
| Routing | A production [Custom Domain](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/) or a `workers.dev` evaluation route |
| Data | Existing KV/R2 resources or [automatic provisioning](https://developers.cloudflare.com/workers/wrangler/configuration/#automatic-provisioning) |
| Integrations | Wrapper-owned Gatekeepers and service bindings without patching upstream |
| AI | A [Workers AI](https://developers.cloudflare.com/workers-ai/) model catalog through [AI Gateway](https://developers.cloudflare.com/ai-gateway/) out of the box, with no API token; which providers and which gateway, and an **Auto** model that lets the gateway choose among them, turned on in `/admin` |
| Operations | [Structured logs, traces, explicit error reports](docs/observability.md), validation, deployment order, and upgrades |

### Architecture

<img src="docs/assets/architecture.svg" alt="Cloudflare OS deployment architecture: users reach one public route, owned by the router Worker, which serves the frontend and proxies /api to the Workshop backend and /gatekeeper/&lt;name&gt; to the matching Gatekeeper. Behind it is the pinned Cloudflare OS release, holding the Workshop kernel, Gadgets, Blueprints, and the default Gatekeepers. Service bindings connect it to the Workers and resources this repository owns: AI Gateway with no API token, custom Gatekeepers, the Error Reporter, and KV and R2 storage.">

The deployment is up to seven Workers, plus any optional Gatekeepers you choose and, with Google, upstream's PDF renderer. A **router** owns the public route and serves the frontend, proxying `/api` to the Workshop backend and `/gatekeeper/<name>` to whichever Gatekeeper the binding name matches; the Workshop, the Context, Scheduler, Web Search and custom Gatekeepers, and the Error Reporter sit behind it with no route of their own, reachable only over service bindings.

The deploy command derives temporary Wrangler files from upstream base configs, builds the frontend in Cloudflare Access mode, deploys the enabled private services before the router that binds them, and removes generated files even on failure. Secrets never enter tracked configuration.

### If you only want branding

A hosted flow deploys the same upstream release to your Cloudflare account without this repository. It builds nothing locally, configures sign-in and your admin emails for you, and leaves the whole `/admin` surface intact: site name, logo, accent color, announcements, agent instructions, featured blueprints, and which connectors your users can reach. Built-in Gatekeepers such as GitHub and Google are still yours to connect with your own OAuth credentials.

<a href="https://os.cloudflare.app/deploy"><img src="https://deploy.workers.cloudflare.com/button" alt="Deploy to Cloudflare"></a>

Anything past that needs your own code or settings, which is what this repository is for: custom Gatekeepers, customized error reporting, your own Worker names, reusing storage you already have, choosing how much logging to keep, and a pinned version you upgrade when you decide. Hosted deployments also run on a `workers.dev` address, so deploy from here if you want the app on your own domain. Come back when branding stops being enough.

## Deploy

### 1. Prepare the workspace

Follow the [quick start](#quick-start) to prepare this checkout. `npx cf-os init my-os` scaffolds the upstream starter; it does not include this fork’s jurisdiction-aware R2 binding.

`pnpm install` installs the submodule's own workspace too, from a `postinstall` hook. If you install with `--ignore-scripts`, run `pnpm cf-os install` afterwards; `pnpm cf-os check` says so if you forget.

`pnpm cf-os init` offers the [Wrangler](https://developers.cloudflare.com/workers/wrangler/commands/#login) sign-in, which deploys, and the `cf` CLI's, which reads defaults from your account, sets up Access, and lets `pnpm cf-os deploy` read the Workers it is about to deploy over. [`packages/cf-os`](packages/cf-os/README.md) lists every command and flag.

Your account needs [Workers](https://developers.cloudflare.com/workers/), [KV](https://developers.cloudflare.com/kv/), [R2](https://developers.cloudflare.com/r2/), [Browser Rendering](https://developers.cloudflare.com/browser-rendering/), and [Dynamic Worker Loaders](https://developers.cloudflare.com/workers/runtime-apis/bindings/worker-loader/). It also needs [Workers AI](https://developers.cloudflare.com/workers-ai/) and [AI Gateway](https://developers.cloudflare.com/ai-gateway/), which the default model catalog runs on. Web Search needs them too, through the account's `default` gateway when the catalog is off, so they are dispensable only with the catalog off and Web Search disabled in `/admin`. [Artifacts](https://developers.cloudflare.com/artifacts/) is optional.

### 2. Configure sign-in

Cloudflare OS supports several sign-in methods. This starter deploys [Cloudflare Access](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/self-hosted-public-app/) mode, which verifies identity before a request reaches the Worker. See [Sign-in methods](docs/customization.md#sign-in-methods) for the alternatives and what switching involves.

`pnpm cf-os init` does all of this: it asks for Worker names, a hostname, admin emails and the AI Gateway, with defaults read from your account, finds or creates the Access application, and writes `deployment.jsonc`. To do it by hand:

1. Choose a public hostname in an [active Cloudflare zone](https://developers.cloudflare.com/dns/zone-setups/), such as `os.example.com`.
2. Create a [self-hosted Access application](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/self-hosted-public-app/) for that hostname.
3. Copy its [application audience tag](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/#get-your-aud-tag).
4. Open [`deployment.jsonc`](deployment.jsonc) and replace the active placeholders. Every control is annotated in place.

Or skip steps 2 and 3: fill in every placeholder except `access.issuer` and `access.audience`, then run `pnpm cf-os access` to find or create the application and write those two.

The hostname belongs to the router, the only Worker here with a public route. Wrangler creates its DNS and TLS at deploy time. For an evaluation without a zone, switch the annotated route to `{ "workersDev": true }` and set `publicBaseUrl` to the resulting origin.

### 3. Validate and deploy

```sh
pnpm cf-os check
pnpm cf-os deploy
```

`check` confirms the account has what `deployment.jsonc` names, then builds everything and dry-runs every deploy; `deploy` does the same and deploys for real, without asking for confirmation. Both also read each Worker they would deploy over, and refuse when its Durable Object storage has been migrated past the pinned Cloudflare OS: older code over newer storage cannot be undone. That read goes through `cf`, so `deploy` refuses without its sign-in (`pnpm exec cf auth login`) or a `CLOUDFLARE_API_TOKEN`, where `check` only says the check was skipped.

With resource values left as `null`, Wrangler provisions storage automatically. For the EU setup, use the explicitly created namespaces, bucket name, and bucket jurisdiction described [above](#before-you-deploy-eu-data-localization).

A Workers AI model catalog is enabled by default and needs no API token: the Workshop reaches AI Gateway over its `WORKERS_AI` binding, which is pre-authenticated inside your account. See [AI models](docs/customization.md#ai-models) to add providers, change the gateway, or turn the catalog off.

Git-backed Context collections are disabled by default. Accounts with Artifacts access can enable them in `context.artifacts`; see [Context Artifacts](docs/customization.md#context-artifacts).

Backend error reporting is disabled in this fork's EU configuration. If enabled, explicit upstream issue events become structured logs in the private Error Reporter Worker; see [Observability and error reporting](docs/observability.md).

### 4. Verify the deployment

- Open the router's hostname and confirm Access signs in with the expected identity, and that it is the only public route into the deployment.
- From a terminal, `pnpm cf-os api whoami` calls the deployment's API as your Access identity (after `cloudflared access login <origin>`), the same way a coding agent can drive it; on a deployment it is for administrators only: see [`cf-os api`](packages/cf-os/README.md#driving-an-instance-cf-os-api).
- Open `/admin`, confirm the email is an administrator, and set Context, Scheduler, Web Search and Custom Gatekeepers to disabled, optional, or enabled.
- If Context Artifacts is enabled, create a Git-backed collection and confirm its repository can be populated and refreshed.
- If the Custom Gatekeeper is enabled, ask for deployment information and confirm its read appears as an observation.
- If the Error Reporter and Workers Logs are enabled, verify that `error_report` events appear in its [Workers Logs](https://developers.cloudflare.com/workers/observability/logs/workers-logs/).
- Fresh EU object state starts with **Scheduled Tasks** and **Web Search** disabled. For an operator-only test, make Scheduler optional, connect it and register one one-shot callback that writes a local receipt. Enable its hook in **Connections**. Verify **Finished** and reopen the Gadget to read the matching receipt before enabling Scheduled Tasks for users. On an existing installation, review active schedules separately.
- If Web Search is enabled, ask an agent to search for something recent. Searches use `aiGateway.name` when it is in this account, otherwise the account's `default` gateway, and need AI Gateway credits or a Ceramic key. See [Workers and routing](docs/customization.md#workers-and-routing).
- For Workers with logging enabled, verify that logs reach the intended destination.

## Customization

| Customize | Best place | Deploy required |
| --- | --- | --- |
| Site name, logo, color, announcements, instructions, connectors | `/admin` | No |
| Sign-in, routes, AI, storage, observability, Worker identities | [`deployment.jsonc`](deployment.jsonc) | Yes |
| Logs, traces, error destinations, browser reporting | [Observability guide](docs/observability.md) | Sometimes |
| Organization APIs and capabilities | [`packages/custom-gatekeeper`](packages/custom-gatekeeper/README.md) | Yes |
| Product behavior unavailable through Worker boundaries | Pinned upstream fork/commit | Yes |

The complete control reference and recipes live in [Customization](docs/customization.md). The upstream [`write-gatekeeper` skill](https://github.com/cloudflare/cloudflare-os/blob/main/.agents/skills/write-gatekeeper/SKILL.md) covers richer integrations.

## Operations and upgrades

- Stream production events with [`wrangler tail`](https://developers.cloudflare.com/workers/observability/logs/real-time-logs/).
- Triage explicit failures and choose export destinations with the [observability guide](docs/observability.md).
- Roll a Worker back from its dashboard deployment history or with [`wrangler rollback`](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/).
- Update with `npx cf-os@latest update`, which merges the starter's `main` and its reviewed pin and writes `.cf-os/update.md` for your coding agent. Follow the [upgrade checklist](docs/customization.md#upgrade) before moving the pinned submodule past the starter's.
- Review the upstream Cloudflare OS documentation and release history before adopting behavior changes.

### Moving here from the hosted deploy (os.cloudflare.app/deploy)

Ejecting an instance created by the hosted flow means redeploying over Workers that already hold your data. Worker names, storage IDs, the public URL, AI Gateway and the Access application all have to be carried across, and each one fails quietly if it is not: the deploy succeeds against empty storage. The version has to be carried across too: a project pinned behind the release the instance runs would deploy older code over storage already migrated, which cannot be undone. One command does both:

```sh
npx cf-os@latest init my-os --take-over <instance> --account <account-id>
```

It creates the project, reads the instance in your account, moves the project's Cloudflare OS pin forward to the release the instance runs, and fills `deployment.jsonc` in. The hosted flow prints this command with what it knows of the instance filled in. In a project you already have, it is `pnpm cf-os init --take-over <instance>`, or **Take over a hosted instance** among `pnpm cf-os init`'s questions; `pnpm cf-os import <instance>` reports the same without changing anything. [Migrating from the hosted deploy](docs/migrate-from-hosted.md) is the guide: what each value protects, what is not carried over, and what to check before the first deploy.
