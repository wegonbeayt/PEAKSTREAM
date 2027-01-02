# Security test report

2 January 2027.

## Where

- Unit and integration tests: Node 22 and Bun 1.4 on a private Linux machine, with local servers as upstreams.
- Browser checks: Chromium, on the live site and on protected previews, with harmless requests only.
- No load test, scan or destructive test was run against the live site. One burst of 66 requests was sent to a preview to see the limit work.

## Results

| Check                             | Result                                                                                                             |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Tests before round two            | 219 passed, 4 failed, 30 skipped                                                                                   |
| Tests after round two             | 252 passed, 4 failed, 30 skipped                                                                                   |
| Type check                        | Passed, except for types of `@fishy/ui`, which cannot be downloaded on the test machine                            |
| Production build                  | Round one: passed on Vercel. Round two: passed locally with stand-ins for `@fishy/ui`; **not yet built on Vercel** |
| Published files                   | No source maps, secrets, or inline scripts                                                                         |
| Dependency audit                  | 0 known problems in 301 packages                                                                                   |
| Protections removed one at a time | Tests failed for all 10, as they should                                                                            |

There is no separate linter in this project; `bun run lint` is the type check.

## What the tests cover

| Requested test                                                               | Result                                     |
| ---------------------------------------------------------------------------- | ------------------------------------------ |
| Private, local, metadata, and disguised addresses                            | Passed                                     |
| DNS rebinding, and redirects to private addresses                            | Passed                                     |
| Invalid certificates                                                         | Passed                                     |
| Unsigned, changed and expired proxy links                                    | Passed                                     |
| Foreign pages and file types through the proxy                               | Passed                                     |
| Range requests                                                               | Passed                                     |
| Limits, oversized requests and answers, parallel work                        | Passed                                     |
| Malformed JSON and invalid input                                             | Passed                                     |
| Error messages and logs without details                                      | Passed                                     |
| HTML in subtitles and names                                                  | Passed, also in a real browser             |
| Hostile and damaged backup files                                             | Passed                                     |
| Content security policy                                                      | Passed on 16 live page views               |
| Access from other websites                                                   | Passed                                     |
| Addresses that accept changes                                                | None exist                                 |
| Login, admin, cross-user access, CSRF, SQL injection, uploads, private media | Not applicable; the site has none of these |

## Failed

Four tests, all older than this work and unrelated to security:

- `streaming/sources.test.ts` (2): expect outdated addresses of two players.
- `anime/anilist/resolver.test.ts` (2): expect a match for titles such as "Part 2 Cour 2".

## Skipped

30 tests in `streaming/connectivity.test.ts` contact real players and only run with `PROVIDER_CONNECTIVITY=1`.

## Limits

- Playback was not confirmed. The test browser shows an empty player on the live site too.
- The installed web app, the Android app and the scraper with real providers were not tested.
- This was done by the same party that wrote the fixes. It is not an independent penetration test.
