# Backup and recovery

| Asset | Method | Frequency | Retention |
|---|---|---|---|
| Firestore | Managed scheduled backups (`gcloud firestore backups schedules create --database='(default)' --recurrence=daily --retention=14w`), plus point-in-time recovery (PITR, 7 days) | Daily + continuous | 14 weeks |
| Firestore (long-term financial) | Monthly `gcloud firestore export gs://<bucket>/exports/$(date +%F)` covering `payments`, `payment_*` and `audit_logs` | Monthly | 7 years (Archive storage class) |
| Storage media | Object versioning on the bucket, with a lifecycle rule deleting non-current versions after 30 days | Continuous | 30 days |
| Config | Rules and indexes are versioned in git | — | — |

Costs: backups, PITR and exports are billed by Google, so **client approval is needed** before enabling them.

## Restore drill (quarterly)
1. Restore the latest backup into a **new** database ID (`gcloud firestore databases restore …`).
2. Point a staging deployment at it and run the smoke tests.
3. Record RPO/RTO. Targets (proposed): RPO ≤ 24h (≤ 5 min with PITR), RTO ≤ 4h.

## Incident: wrong payment state
Never edit payment documents by hand. Use Admin → Payments → Reconcile, which records an audited, immutable event.
