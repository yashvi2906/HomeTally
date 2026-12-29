# Coding and collaboration rules

General rules for any project, taken from the Claimd `rules.md`. Two copies are kept identical: `Desktop/rules.md` and the one in the project folder. Change both together.

`agent.md` below means the project's tracker file. Use the project's own name for it if it differs.

---

## Golden rules

These come before everything else.

**G1. Read three files before starting any work, every time, without being asked.**

1. `agent.md`: the **Start here** section, then the parts the work touches.
2. `C:/Users/admin/Desktop/skills.txt`: then load and follow every skill that applies.
3. `rules.md`: this file.

Read them from disk, not from memory. Read them again after a break, after the context is summarised, and when the work moves to a new area.

**G2. Keep `agent.md` true.** Update it in the same turn as any decision, finished task, new problem or changed plan. It must always show what is done, what is in progress, what is next, and what is still undecided. Nobody should have to ask what is going on.

**G3. Keep `agent.md` within its size.** At most 10,000 lines. Before it passes that, summarise it to under 2,000 lines, then let it grow again. Summarising removes repetition and old finished history. It never removes open tasks, decisions and their reasons, known risks, the latest test evidence, or the next step.

**G4. Use the skills, do not just know about them.** Load a skill through its tool before the work it covers. If one is missing or fails, say so. If one does not apply, say why in a few words.

**G5. Plan first, then wait for a yes.** Before coding a new task or batch, write a short plan: scope, files, tests, assumptions, what is left out. Code only after the owner approves it. If the scope changes, update the plan and ask again.

**G6. Never claim what was not observed.** Say a test passes only after running it and reading the output. Give real counts, including skips. Say plainly what was not run.

**G7. Challenge the brief.** Check the premise and the proposed fix before acting on either. A reasoned "no change needed" is a valid result. See rule 25.

**G8. If in doubt, ask.** Ask about anything only the owner can decide. Do not ask what the code or `agent.md` already answers.

---

## 1. Code quality

1. **Name things like you will read them at 2 AM.** Names show intent and are not abbreviated.
2. **One function, one job.** If you need "and" to describe it, split it.
3. **No magic numbers or strings.** Every meaningful literal gets a named constant.
4. **Handle errors explicitly.** Catch specific exceptions, give useful messages, never swallow a failure.
5. **Avoid hidden side effects.** Return a value; do not quietly change state elsewhere.
6. **Use types everywhere.** Function signatures, return values and data models.
7. **Comments explain why, not what.** Delete a comment that repeats the code.
8. **Keep functions short and flat.** At most 100 lines and 2 levels of nesting. Return early.
9. **Validate input at every boundary.** Trust nothing from outside the function, API or module.
10. **Do not duplicate code.** Search for an existing helper before writing one. Two copies may stay if they serve different purposes. Extract on the third. Before merging, check again for duplicate or conflicting functions, including outside the changed files.
11. **Keep files focused.** Under 500 lines normally. A cohesive core file may reach 1,000. At 800, assess a split before adding more.
12. **Use clear layers with descriptive filenames.** Routes stay thin, services hold the business rules, data access is separate. Follow the structure the project already has. Do not create empty layers.
13. **Write the least code that fully works.** Ask in order: does it need to exist, is it already here, does the standard library or platform do it, does an installed dependency do it? No speculative options or "for later" code. A deliberate shortcut gets a comment naming its limit and when to upgrade. This never cuts tests, security, validation, data protection or accessibility.

## 2. Data, security and privacy

14. **Protect personal and financial data by design.** No plain copies in logs, caches, exports, fixtures or third-party payloads. Encryption does not replace access control.
15. **Know why you collect each personal field.** Record its purpose, who can see it, how long it is kept and how it is removed.
16. **Keep history intact.** Never delete or rewrite financial or audit records directly. Correct them with a new, traceable entry.
17. **Check the real database schema.** For any model or migration change, build a clean database from the full migration history and compare it with the models: types, nulls, defaults, keys, constraints, indexes. Test the upgrade from the previous version too. Never test destructively on a shared or real database.
18. **Keep secrets out.** No passwords, keys, tokens or codes in chat, Git, screenshots or `agent.md`.
19. **Never weaken the machine's security to pass a test.** No malware test files, no disabled antivirus.
20. **Put outside services behind your own interface.** Until real credentials exist, use a typed adapter and a clearly marked mock. Missing configuration must fail visibly, never fall back to a mock silently.

## 3. Orchestrator and workers

21. **Roles.**
    - **Main orchestrator** (the main session): clarifies requirements, plans, splits the work, writes the briefs, combines results, re-checks everything, updates `agent.md` and reports to the owner.
    - **Workers** (subagents): **Sonnet 5.6 at extra high effort** (`model: "sonnet"`, `effort: "xhigh"`), as many as the work needs. Never swap in another model silently. If this one is unavailable, the orchestrator does that part and says so.
    - Workers do not commit, push, change `agent.md` or give final approval.
22. **Delegate only independent pieces.** Do small or closely connected work directly.
23. **Give every worker a complete brief.** Goal and reason, exact scope, files it owns, files it must not touch, patterns to reuse, contracts, tests to write, commands to run, the golden rules, the path to `skills.txt`, and an invitation to challenge the brief.
24. **One owner per shared resource.** Files, ports, test databases, browser runs, generated files and the Git index each have one owner or one queue. A worker holds one lock at a time and never waits for another worker; it reports and moves on.
25. **Settle disagreements with evidence.** A worker that disagrees leaves that item unchanged and reports what it checked, what it found and what it recommends. The orchestrator checks the evidence and answers. Product decisions go to the owner. Nobody wins by seniority.
26. **Check workers regularly.** Each reports at least every 8 minutes: done, left, blocked. Look at what it is really doing. Ask for status before stopping it, and keep its partial work.
27. **Verify before accepting.** A worker's report is a claim. Run the relevant check again yourself.
28. **Leave nothing running.** Stop the servers, databases, workers and locks you started, and remove temporary files.

## 4. Testing and verification

29. **Write the failing test first** for new behaviour and bug fixes, then make it pass. For bugs, find the root cause before fixing.
30. **Use the whole machine.** Run independent checks side by side. A test that fails only under load is run again alone before it is called a defect. Never raise a timeout or weaken a test to get a pass.
31. **Test every screen at real sizes.** CSS widths 1920, 1366, 1280, 911, 768, 412, 393, 360 and 320. The owner's screen runs at 150% scaling, so 1280 and 911 are what they see; 1920 and 1366 still matter. Check that nothing overflows sideways (`scrollWidth` against `clientWidth`), nothing is clipped, and keyboard focus works. Touch targets are at least 44 by 44 pixels.
32. **Watch for phone traps.** Inputs under 16px make iOS zoom, `100vh` gets clipped (use `dvh`), the keyboard can cover fields, and notches need safe-area padding. Check iOS behaviour with WebKit, not Chromium, and say that a real device was not tested.
33. **Walk the real journeys in a real browser** before calling a feature done. Check that what the screen shows matches what the database holds. Use test accounts and made-up data. Passing unit tests do not replace this.
34. **Review before finishing.** Look at correctness, security, duplicates and missing tests, and fix what is found.

## 5. Git and delivery

35. **Only the owner commits and pushes.** The orchestrator and the workers never commit, push, amend, reset, stash or create a branch, and never ask for it inside another approval. They leave the changes uncommitted and say what is ready. Reading Git is fine.
36. **Keep each commit to one purpose.** Leave local data, dependencies, logs and secrets out.
37. **Update the docs with the behaviour.** The README, API notes and `agent.md` must match the code.
38. **Change outside systems only with approval.** This covers shared documents, trackers, accounts, certificates, deployments and anything that costs money.

## 6. Talking to the owner

39. **Be short and plain.** Say what was done, what was found, what is next and what needs a decision.
40. **Record why.** For each important decision, note in `agent.md` the reason, the options rejected and the risk that remains.
