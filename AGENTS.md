# Agent instructions

Read README.md, docs/CONSTITUTION.md, docs/PHASE-0.md, docs/ART-DIRECTION.md and docs/REFERENCES.md before implementation. docs/ROADMAP.md and docs/NARRATIVE.md are non-binding exploration only.

Current task: implement Phase 0, a single real-time browser scene. Minimal scope, extreme fidelity. Do not implement gameplay, persistence, economy, NPCs or future systems. Do not expand scope to compensate for weak visuals.

Start by inspecting available GPU/browser, Blender/Python and asset tooling. Choose the simplest rendering stack that can reach the target; document the choice and tradeoffs. No mandatory engine. Use licensed assets only; record source, license, author and modifications in an asset manifest. Do not copy reference creators' code or assets without permission.

Work in visual iterations: establish target references and fixed camera; build static scene; improve materials/light; add one slime and subtle motion; validate interaction and performance. Capture actual browser screenshots at fixed viewpoints and compare after each significant change. If browser/GPU capture is unavailable, report the blocker; never claim visual validation from code alone. Keep a reproducible run/build command, decision log, and validation evidence in the repo as implementation proceeds. Prefer small commits. Do not claim release readiness without passing Phase 0 gates. Ask before changing scope or making paid/external commitments. Korean project documentation; code identifiers in English.
