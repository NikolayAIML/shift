---
name: shift-arena
description: High-ROI parallel coding architecture using scoped handoffs, isolated Git worktrees, diverse rival candidates, blind spec tests, and differential cross-verification. Use when tackling multi-file bugs, tricky refactors, regressions, or when offloading heavy work to cheaper/faster models via Shift MCP to get flagship-grade accuracy at a fraction of the cost.
license: MIT
---

# Shift Arena — High-ROI Parallel Coding Protocol

Get flagship-grade engineering reliability from fast, inexpensive models by replacing single-thread trial-and-error with **dependency-aware parallel execution**, **scoped handoffs**, **isolated Git worktrees**, and **blind cross-verification**.

> Verified baseline: **48/51 (94.12%)** on SWE-bench Pro V2 HARD-51 using `DeepSeek V4.1 Flash` under `$0.40/task` in offline containers (`https://github.com/chen9965/shift`).

## Choose Your Execution Path

### Path A — MCP-Accelerated Offload (Recommended when `shift` MCP is connected)

If `shift_arena_solve` is available in your tool list, delegate heavy or multi-file tasks directly to Shift's parallel engine running on a cheaper/faster model (DeepSeek, OpenRouter, local Ollama, or secondary connection) so your main session keeps its context clean and saves quota:

1. Call `shift_connections` if you need to check which cheap/fast models are ready.
2. Choose the tier that matches task complexity:
   - **`tier: "fast"`** (default — 5 seats, 3 waves, 2 isolated worktrees): everyday bugs, medium features, rapid refactors.
   - **`tier: "full"`** (12 seats, 4 waves, 3 diverse isolated worktrees + differential discriminating test matrix): gnarly cross-module bugs, subtle regressions, strict interface contracts.
3. Call `shift_arena_solve({ goal, workspacePath, tier })`.
   - Pass a crisp, self-contained `goal` (exact error messages, target behaviors, and acceptance criteria).
   - Shift runs all candidates in isolated Git worktrees and returns the winning verified unified diff, test proof, and token/USD cost receipt **without mutating your working tree**.
4. Inspect the returned diff and test evidence, apply cleanly, and run one final targeted verification in the main repo.

To connect Shift MCP if not yet installed:
```bash
claude mcp add shift -- npx -y @shift-run/cli mcp
# or inspect setup for Codex / Cursor / OpenCode / Antigravity:
npx -y @shift-run/cli setup
```

---

### Path B — Native Parallel Protocol (Works in any agent with subagents, zero MCP needed)

When running purely inside your current coding agent, follow Shift's exact scoped-handoff multi-wave DAG:

#### Wave 1 — Parallel Read-Only Scouts (Scoped Context, Never Dump Full History)
Launch read-only scouts in parallel (no file edits):
1. **Code & Interface Scout**: Locate exact files, symbol definitions, call chains, and public contracts with line numbers.
2. **Test & Spec Scout**: Find and run one fast, concrete local test command; break the user request into a numbered checklist `[R1..Rn]`.
3. **Edge-Case Scout** *(Full tier)*: Audit backward compatibility, null/empty/malformed inputs, exact error messages, platform differences, and existing callers.

Pass **only compact structured handoffs** (file paths, line numbers, `[R1..Rn]`, exact test command) to Wave 2 — do NOT replay raw conversation logs.

#### Wave 2 — Isolated Rival Candidates + Blind Spec Tests
Run independent builders in **separate Git worktrees** (or clean isolated branches) so they never corrupt the main workspace or each other:
1. **Candidate A (Minimal Surgical)**: Smallest clean diff matching existing repository style; covers `[R1..Rn]` and passes regression tests.
2. **Candidate B (Clean-Room / Edge-Case Specialist)**: Works from the original spec + test command without inheriting Candidate A's assumptions; defends every boundary, malformed input, and caller contract.
3. **Candidate C (Optional Full Tier — Defensive Specialist)**: Focuses specifically on failure paths, error messages, and backwards compatibility.
4. **Blind Spec-Test Author (Read-Only)**: Without reading any candidate's code, writes adversarial test cases covering both `[R1..Rn]` and negative edge cases.

#### Wave 3 — Fresh-Context Verification & Differential Matrix
Never trust a builder's self-reported "all tests pass":
1. Inspect each candidate's `git status` and `git diff` in a fresh context:
   - Reject skipped/focused tests (`.skip`, `.only`), weakened/deleted assertions, empty catch blocks, hardcoded secrets, or untracked temp files.
2. Run the blind spec tests and affected module test suites against each candidate.
3. **Differential Check**: Whenever Candidate A and Candidate B disagree on an edge case, write a small discriminating test anchored to the original specification to prove which behavior is right.

#### Wave 4 — Cross-Audit Synthesis & Clean Handoff
1. Pick the cleanest passing candidate (`WINNER: A | B | C`).
2. Cherry-pick any genuine edge-case improvements from rival candidates without bloating the diff.
3. Run the full relevant test suite until green, verify `git status` has zero leftover probe files, and present a concise unified diff + verification summary.
