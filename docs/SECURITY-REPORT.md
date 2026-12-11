# Security report

Scope: the application source, `firestore.rules`, the Apps Script files and the repository. Findings are from code review and automated tests in this project. **Not performed:** a penetration test, a review of the live Firebase project settings, or execution of the Firestore rules in the emulator (see "Open items").

## Controls in place
| Area | Control | Evidence |
|---|---|---|
| Authentication | Firebase email/password, e-mail verification, password reset | `AuthProvider.jsx`, app smoke test |
| Authorisation | Role-based rules; roles come from `roles/{uid}` documents that clients cannot write; deny-by-default catch-all | `docs/ROLES-AND-PERMISSIONS.md` (generated from the rules) |
| Data isolation | Customers read only their own orders, measurements, payments, deliveries, tasks and revisions | rules + emulator test cases in `scripts/verify-firestore-rules.mjs` |
| Financial integrity | Quality gate on completion; append-only ledgers, stock movements with arithmetic checks, closed POS shifts immutable, integer kobo in new modules | rules + browser tests |
| Audit | Append-only `auditLogs`; new modules write events | browser tests assert events |
| Measurement history | Edits require a matching append-only revision record | rules + 26 tests |
| Input validation | Field allow-lists (`hasOnly`), type/length checks in rules; UI validation | rules |
| Output safety | React escapes by default; the only `dangerouslySetInnerHTML` renders a locally generated QR SVG; all `document.write` print paths escape user data; CSV export neutralises spreadsheet formulas | code scan; hostile-name regression test |
| Secrets | No keys, tokens or service accounts in the repository (pattern scan clean). Firebase web config is public by design. | scan |
| Files | Uploads go through the company Apps Script; metadata in Firestore | `google-apps-script/` |
| Public catalogue | Visitors read only `publicProducts`, a projection built from a pinned allow-list. Rules require it to mirror the real, published, non-archived product and reject any other field; the private `products` collection stays closed to visitors. | unit leak tests, rule tests, e2e test with `products` reads blocked |
| Reports | Reads are bounded; datasets a role cannot read are excluded and named, never silently zero | `test_reports.py` |

## Findings and fixes during this audit
1. **Measurements were overwritten in place** (violated §7). Fixed: revision records enforced by rules.
2. **Orders could be completed without a quality inspection.** Fixed: rules gate *final_approval, completed, ready_for_collection, dispatched, delivered*; a drift-guard test keeps rules and app in agreement.
3. **Config cache did not notify screens** after saving settings (UX, found by test). Fixed.
4. **Encoding-dependent regex** in CSV export (found by test). Fixed: no non-ASCII in regex literals.
5. Three form controls lacked accessible names (accessibility). Fixed.
6. **Cost price could not safely be public** (it lives on the product record). Fixed by design: separate sanitised `publicProducts` record, written in the same batch, verified by rules.
7. **Rule/projection mismatch on image URLs** (found in review): the projection kept only HTTPS images while the rule demanded equality, which would have blocked publishing. Fixed: the rule now allows an empty image or exactly the product's own HTTPS URL; over-long URLs are dropped, never truncated.
8. **Availability filter hid every public design** (found by looking at the page): it counted stock, which public records do not carry. Fixed with an availability-based check.

## Residual risks / open items
- **Firestore rules have not been executed** in this audit environment. Run `node scripts/verify-firestore-rules.mjs` under the Firebase Emulator (CI does) before deploying; treat any failure as a release blocker.
- `publicSettings/businessConfig` is publicly readable by design (appointment types, categories, policy text). Do not put anything private in it.
- Rules cannot validate each element inside list fields (e.g. appointment type strings); only the Super Admin can write them and the UI validates entries.
- Public product records are visible to everyone by design (name, category, description, photos, price, sizes/colours/fabrics, availability). Do not put anything private in those product fields.
- Barcode uniqueness is enforced in the UI (and by the single admin writer), not by the database.
- Backups cover top-level collections and exclude Firebase Authentication accounts.
- No rate limiting or App Check is configured; consider enabling Firebase App Check, which also limits automated scraping of the public catalogue.
- `scripts/lint-rules.mjs` is a structural lint (brackets, quotes, operators, helpers) that passes on the original and current rules and catches injected typos; it does not replace the Firebase compiler/emulator.
