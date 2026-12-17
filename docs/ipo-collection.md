# IPO public information collection

The site now reads its own persistent IPO dataset. Customer requests do not trigger upstream crawling. No API keys or brokerage credentials are required for these collectors.

## Sources and schedule (Asia/Seoul)

| Source | List cadence | Detail cadence | Request budget |
| --- | --- | --- | --- |
| Npay Ustock public HTML and IPO sitemap | Every hour, at minute 05 | Current subscriptions/recent listings hourly; older/preliminary issuers rotate after six hours | At most 30 detail pages per run |
| 38 Communication public offering tables | Every hour, at minute 05 | Rotating detail checks after six hours | At most 12 detail pages per run |
| DART published RSS | Every 15 minutes, at 05/20/35/50 | RSS metadata only | One feed per run |

A one-minute scheduler checks persisted nextRunAt values and catches up after restarts. Initial collection starts after the web server is ready. The application must remain running with one replica and its persistent volume attached; an hourly platform cron is not required. Existing Railway service napy has one replica and /data mounted. Multiple replicas sharing this file store are not supported.

Public availability does not grant unrestricted reuse. Npay's published terms include automatic-access/commercial-use restrictions; keep the source's terms and permissions under review. The collectors check robots policies and never use user cookies, login tokens, CAPTCHA workarounds or proxy rotation. The Npay calendar JSON endpoint returned LOGIN_REQUIRED and is deliberately excluded. KIND returned a firewall page instead of robots policy; it is not advertised as an active source. News is limited to title/publisher/date/original link, with no article body or user discussion collection.

## Collected facts

Company/security identifiers; IPO preparation stages; subscription, book-building, listing, refund, payment and allocation dates; final offering price and indicative price band; underwriters; institutional versus retail competition; offered/listed shares; lockup/free-float and commitment ratios; publicly supplied financial figures; document links. Missing source fields remain missing; dates and prices are never generated from assumptions.

The homepage IPO list, calendar, issuer details, stock IPO tab, preparation list and IPO quote/news cards read this same dataset. Existing historical post-listing comparison charts remain explicitly dated historical examples.

## Storage and provenance

- IPO_ENGINE_DATA_PATH defaults to /data/ipo-engine.json, independent of the encrypted membership store.
- Schema 2 persists source observations, per-field source URL/hash/observation time, the canonical projection, source cursors, next run times, recent run results and changes.
- Each update uses a temporary file, fsync and rename. The previous file is retained as .bak; invalid primary JSON can recover from the backup.
- Existing v1 data is copied to .v1-backup. Unverified v1 records are not silently promoted into current data.
- The main file retains up to 3,000 canonical companies, 4,000 disclosure records, 3,000 change entries and 500 run summaries.
- ipo-observations/YYYY-MM-DD stores normalized factual observations, original response hashes and field changes. It retains at most 30 days or 50 MiB. It does not archive full articles or discussions.
- No secrets, account data or source authentication values are stored in IPO artifacts.

Security codes remain strings, including alphanumeric codes and leading zeros. Code-free records join by normalized name only when exactly one matching security code exists. Different codes with the same name remain separate. Within a source, discovering a code migrates the earlier source identity, preventing false self-conflicts.

Fresh populated facts are preferred to missing values. Fresh candidates then use source priority (Npay 70, 38 50); each differing alternative retains its provenance. A source null clears its own prior value, while another fresh populated source can fill the field. Missing fields do not refresh their original observation date. Withdrawn/cancelled issuers are excluded from active schedules. Correction records retain before/after values and source links.

## Failure and freshness

Normal empty RSS is ok_empty. Changed schemas, malformed dates, blocked pages, network failures and HTTP failures have separate statuses. A source batch is validated before replacing its observations; bad data cannot erase the last good records. Retained start/end pairs are validated after partial corrections. HTTP 429/Retry-After stops detail collection and controls the next attempt. Other failures back off from 15 minutes, or one hour for access blocks, up to six hours. Requests are sequential, rate limited per host, bounded in size/time and limited to fixed source hosts. Cross-host redirects are rejected.

### Verification notes — 2026-12-18, Asia/Seoul

The published DART URL, `https://dart.fss.or.kr/api/todayRSS.xml`, returned a valid empty RSS document during the initial public-source check. A later verification returned HTTP 503 with `upstream connect error or disconnect/reset before headers` for both Node fetch and Python urllib using the same collector identity. The robots URL also returned that 503. This is an observed upstream connection failure, not evidence of an invalid RSS parser or a Node-only TLS/redirect bug. The source remains on automatic retry and must not be described as successfully collecting current disclosures until its last-success status confirms recovery. No cookies, proxy changes or alternate restricted paths are used to recover it.

Source disagreement is retained without inventing a conversion. In the verification samples, Npay's `공모주식수` and 38's `총공모주식수` differ for JNTG, Destin Power and MDS Korea. The 38 values explicitly include the sum of newly issued and existing shares being offered, so the difference cannot be resolved merely by treating one field as new shares and the other as total shares. Keep both source values, observation times and the conflict flag until an authoritative correction is available. A reported precision difference in a commitment ratio is also retained rather than silently rounded into agreement.

Field observation time, value-change time and collection success time are distinct. Records whose material dates/prices are older than the freshness threshold are marked stale; pages show the last confirmation time. Storage failure is visible independently of collection success. Sources with partial detail coverage report counts/warnings so a successful list fetch does not masquerade as complete detail coverage.

## Operator view and internal endpoints

/ADMIN/ipo uses the existing administrator login and shows collection status, counts, cadence, next run, persistence status and before/after changes. It does not appear in customer navigation.

- GET /api/ipo/health — aggregate health, counts and schedule
- GET /api/ipo/keyless?limit=500 — stored canonical records and provenance
- GET /api/ipo/calendar — stored calendar projection, ongoing and upcoming records
- GET /api/ipo/company/:code — same record as the detail page
- GET /api/ipo/offers?begin=YYYYMMDD&end=YYYYMMDD — collected offering dates
- GET /api/ipo/disclosures — stored RSS disclosure metadata

The pre-existing optional official key-gated offers/disclosures adapter remains reachable with source=official. These optional adapters are not required by the customer pages and are not included in keyless-source health.

## Validation and local operation

npm test runs parser fixtures, calendar/detail presentation, merge/correction/persistence/scheduler and HTTP-access-policy tests. node audit/ipo-e2e.mjs additionally exercises the homepage, filters, issuer navigation, matching API response, administrator access and mobile layout using isolated temporary data. Playwright Chromium must be installed for that browser test. GitHub Actions runs both test layers on relevant pushes.

For local-only fixtures set IPO_ENGINE_DISABLED=1 and set IPO_ENGINE_DATA_PATH to a separate temporary file. Production network checks must inspect actual record counts and source success times; HTTP 200 or deployment SUCCESS alone does not verify data ingestion. Runtime logs begin with [ipo-engine] and include collected/collection_failed/persistence_failed events. Never print membership secrets while investigating collection.
