# Production release gate — current status

Developed by M&D Technologies

- Backup evidence: matching verification JSON SHA-256 and two reported full-stream-readable archives. Archive restore rehearsal not performed.
- Production database: atomic release committed; 27/27 RLS tables, 18/18 exact required RPC signatures, 16 restricted mutation functions. Owner and existing settings preserved. Production SQL smoke test passed with rollback; zero test rows remained.
- Application release: dependency installation, full build, real Auth login, browser/API, PDF and print acceptance remain pending on the deployment machine.

Follow [PRODUCTION-DEPLOYMENT.md](PRODUCTION-DEPLOYMENT.md). Do not repeat migrations or backup preparation for this release. Keep the manual archives in a secure permanent location outside the project and retain them for recovery.
