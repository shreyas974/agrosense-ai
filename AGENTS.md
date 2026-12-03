# Team implementation rules

Read docs/TEAM-RULEBOOK.md before editing. This repository currently contains planning documents, not a completed application.

- Preserve the fixed architecture: Next.js/TypeScript, Firebase, Vercel, browser simulation and separate Python inference.
- Edit only the assigned scope. Shared contracts and dependency changes require coordination in the pull request.
- Never invent metrics, claim quantum advantage without evidence, or describe simulated readings as real sensor measurements.
- Never give inference code hidden scenario truth. Keep evaluation labels separate from observations.
- Authenticate backend requests and authorize ownership independently. Firebase Admin bypasses Firestore rules.
- Keep secrets server-side. Never commit .env files, private keys, datasets or checkpoints.
- Use deterministic fixtures while other components are unfinished; label fixture mode visibly.
- Do not replace another member's work, reset shared history, or force-push main.
- Run checks relevant to the change and report their actual results. Do not claim unrun checks passed.
- Do not deploy, incur cloud charges, delete data, or change account access merely as a side effect of coding.
