# Game Test Patterns — Edge Cases & Regression Patterns

> **Subagent context**: when the game-testing Design phase is dispatched, this file is part of the subagent's "Context docs" briefing component. Load when designing test cases for gameplay mechanics, progression, multiplayer, or AI systems. Covers edge cases, boundary conditions, and patterns from prior game-testing regressions.

**ISTQB GA Game Testing guidance**: test design for games emphasizes state management, real-time I/O, physics, and concurrency. This reference bridges standard ISTQB test techniques (EP, BVA, State-Transition) into game-specific domains.

---

## Pattern 1: Mechanics (Input, Physics, Collision)

### Boundary Value Analysis (BVA) cases

**Input timing**:
- Rapid successive button presses (5-10 per 100ms) — detect input buffering, race conditions.
- Input during animation (e.g., jump during dash) — verify animation-state machine transitions.
- Input during network lag (latency spikes) — validate client-side prediction vs server authoritative state.

**Physics/collision**:
- Movement into static geometry (walls, cliffs) — verify no clipping or teleporting.
- Movement along boundary (ledge walking) — detect off-by-one pixel collisions.
- Mass/gravity edge cases (0 gravity, extreme mass ratios) — verify physics solver doesn't explode.
- Simultaneous collisions (character hit by multiple objects) — ensure deterministic resolution.

### Regression patterns from prior games

| Issue | Root cause | Test case | Detection method |
|-------|-----------|-----------|------------------|
| Character clips through wall on 90° corner | Swept collision missed at frame boundary | Move diagonally toward corner at max speed; measure penetration depth | Frame-by-frame collision debug renderer |
| Jump height varies based on FPS (60 vs 120) | Gravity applied per-frame, not per-second | Jump on 60Hz rig + 120Hz rig; measure jump height | Frame-time histogram + height measurement |
| Gamepad input "sticks" during cutscene | Input event not consumed | Send cancel input during cutscene transition | Verify input state cleared |
| Camera clips into character head | Physics body radius not updated on LOD change | Switch LOD (low-poly character model) during gameplay | Raycast from camera to character; measure clip distance |

**Edge case test template**:

```
TC-ID: MECH-<N>
Title: <system> edge case: <boundary condition>
Precondition: Game at <state>, character at <position>, velocity <vector>
Action: <input sequence or environmental trigger>
Assert: <physics/animation outcome> within tolerance <delta>
Device profile: all (physics deterministic across devices)
Network: none (mechanics tested client-side)
```

---

## Pattern 2: Progression (Save/Load, Unlocks, Economy)

### State-Transition testing (extended state machine)

**Save/load cycle**:
- State → Save (T0) → Load (T1) → Assert(State(T1) == State(T0))
- Partial save (crash during write) → corrupted save file → load attempt should fail gracefully.
- Save at every state transition (idle → combat → pause → resume → exit) → verify each transition persists.
- Save on different devices → load on different device (cloud sync) → assert byte-exact equality (or at least semantic equality).

**Unlock dependencies**:
- Linear unlock (complete Level N → unlock Level N+1) — BVA: Level N-1 not enough, Level N exactly enough, Level N+1 surplus.
- Branching unlock (4 skills, unlock all-skills bonus if 3+ acquired) — Pairwise: combinations of skill acquisition order.
- Time-gated unlock (daily login streak) — State-Transition: day 0 → day 6 → day 7 (bonus) → day 8 (no change).

**Economy balance**:
- Resource cap (max 999 coins) — BVA: 998, 999, 1000 (expected overflow).
- Pricing edge cases (item cost = 0, cost > max resource) — EP: free item, expensive item, unaffordable item.
- Currency conversion (100 soft currency = 1 premium currency) — rounding edge cases (99 soft + discount).

### Regression patterns

| Issue | Root cause | Test case | Detection |
|-------|-----------|-----------|-----------|
| Coins lost after game crash during shop purchase | Purchase deducted coins, then failed to grant item | Crash mid-transaction; load and verify coins/item | Assert coins == pre-purchase OR item granted |
| Progression softlock: Level 5 requires 100 XP, but max XP is 99 | Unlock requirement not validated at design time | Complete Level 4, gain 99 XP, attempt Level 5 unlock | Level 5 should be unlockable at 99 XP (or error message) |
| Daily login streak reset on timezone boundary | Streak check used client time, not server time | Change device timezone during streak | Verify streak persists across timezone change |
| Saved game compatible only with same app version | Save format changed without migration | Save on v1.0, update to v2.0, load → expect migration | Load succeeds; progression preserved |

---

## Pattern 3: Multiplayer (Network, Lag, Cheats)

### Network condition simulation

**Latency profiles** (use network throttling):
- 0ms (LAN): baseline; all systems should work perfectly.
- 50ms (local network): acceptable for most games.
- 100–200ms (continental): noticeable but playable (FPS shooter tolerance threshold: ~167ms).
- 300–500ms (intercontinental): permadeath-style games unplayable; slower-paced games tolerate.
- 1000ms+ (satellite): one-way latency equivalent; detect disconnection and reconnect.

**Packet loss**:
- 0% (no loss): baseline.
- 1% (occasional drops): acceptable, triggers retransmit or prediction.
- 5% (common drops): visible desyncs; verify game handles gracefully.
- 10% (severe): expect frequent resync or disconnect.

**Disconnection + reconnect**:
- Disconnect for <5s, then reconnect → verify game state resynchronized, no data lost.
- Disconnect for >30s → expect timeout + kick to lobby.
- Disconnect during critical action (boss attack) → verify action resolved server-side, client catches up.

### Cheat detection & anti-tampering

**Client-side validation bypass**:
- Modify health directly (game memory edit) → server health doesn't match → kick from match.
- Speed hack (network throttle → appear faster to others) → server validates position per tick → detect impossible velocity.
- Duplicate item (modify inventory without server request) → server authoritative inventory check → mismatch → rollback.

**Save-data tampering**:
- Hex-edit save file (change level to 99 without progression) → checksum validation fails → refuse load (or roll back to backup).
- Copy high-score save to low-score account → validate save ownership (account ID embedded) → ownership check fails.

### Regression patterns

| Issue | Root cause | Test case | Detection |
|-------|-----------|-----------|-----------|
| Teleporting during high latency (position out-of-sync) | Client position sent, server validates against old pos | Spike latency to 500ms; move character diagonally | Server detects impossible position delta; corrects client |
| Duplicate items after disconnect → reconnect | Server granted items, disconnect prevented ack, reconnect re-grants | Disconnect during item-grant RPC; reconnect | Verify item count == 1, not 2 |
| Desync on large numbers (e.g., 999 HP vs 1000 HP due to int overflow) | Network protocol uses 8-bit integer for HP | Award +1 HP to max-HP character (999) | HP wraps or caps (depends on impl) |
| Speed hack (client reports movement but server doesn't update) | Server accepts any position, no validation | Modify client velocity; send position updates | Server detects position > max-velocity; corrects |

---

## Pattern 4: AI (Behavior, Difficulty, Fairness)

### Behavior tree validation

**State coverage** (State-Transition + Decision Table):
- Idle → Patrol → Alert → Chase → Attack → Retreat → Idle (cycle).
- For each transition: verify condition is true, verify action executes (animation, sound, effect).
- For each state: verify timeout or event-driven exit (no infinite loops).

**Difficulty-scaling edge cases**:
- Difficulty 1 (easiest): AI health 10, damage 1 — player should win easily.
- Difficulty 5 (hardest): AI health 50, damage 20 — player should struggle.
- Difficulty 3 (medium, midpoint): verify no discontinuity at difficulty boundary (e.g., health doesn't jump from 30 to 70).

**Fairness metrics** (opponent win rate analysis):
- Target: 40–60% win rate vs AI at matched difficulty.
- <40%: AI too strong (reduce damage or health).
- >60%: AI too weak (increase damage or health).
- Measure over N matches (minimum 30 per difficulty).

### Regression patterns

| Issue | Root cause | Test case | Detection |
|-------|-----------|-----------|-----------|
| AI jitters at obstacle corners | Pathfinding update rate too high, causes re-pathing | Place AI near wall corner; observe animation | AI should smoothly round corner, not stutter |
| AI never uses special ability | Behavior tree condition never true | Test all difficulty levels; measure ability use rate | Ability use rate > 0% |
| Difficulty Easy is harder than Normal | Scaling formula inverted | Play matches on Easy vs Normal; compare win rates | Win rate(Easy) > 50%; Win rate(Normal) < 50% |
| AI "rubber-bands" (warps toward player after fall) | Pathfinding recompute too aggressive | AI falls off ledge; measure teleport distance | Distance < max-normal-movement per frame |

---

## Pattern 5: Performance (FPS, Memory, Battery)

### Frame-time profiling

**Histogram analysis**:
- Frame times: p50 (median), p95, p99 → detect frame skips, stutter.
- Expected: p50 ≤ 16.7ms (60 FPS), p99 ≤ 50ms (20 FPS min acceptable).
- Regression: any frame > 2 × p50 is a stutter event; count stutter events per test run.

**Scenario-based profiling**:
- Gameplay idle (no input, no activity) → baseline FPS (should be capped, e.g., 60).
- Gameplay active (full screen activity, max entity count, VFX) → measure FPS drop.
- Loading screen (asset streaming) → measure load time, monitor memory during load.
- Pause menu (UI rendering) → measure FPS (often throttled or fixed).

**Memory profiling**:
- Baseline memory (game boot, no scene) → measure heap size.
- Gameplay memory (active scene, entities loaded) → measure heap + heap growth rate.
- Memory after cleanup (level unload) → verify memory returned (no leak).
- Heap fragmentation (repeated allocate/free cycles) → detect growing gaps in free-list.

### Battery / thermal profiling (mobile/console)

**Battery drain rate** (mAh per minute):
- Idle (game paused) < 5 mAh/min.
- Gameplay at 60 FPS: target < 50 mAh/min.
- Gameplay at 120 FPS: target < 100 mAh/min.
- Sustained gameplay (30-min session) → measure total drain.

**Thermal throttling**:
- Sustained 60 FPS for 30 min → measure CPU/GPU temperature.
- If > 45°C, OS may throttle → detect FPS drop in tail of test.

### Regression patterns

| Issue | Root cause | Test case | Detection |
|-------|-----------|-----------|-----------|
| FPS drops to 20 when fog enabled | Fog shader too expensive | Enable fog; measure frame time | Frame time > 50ms |
| Memory leak in multiplayer (grows over 30 min) | Disconnected players' data not freed | Play 30-min match; monitor heap | Heap size increases monotonically |
| Battery drain: 80% → 0% in 1 hour | GPU never throttled, CPU at 100% | Play game for 1 hour; measure battery | Battery drain > 80% per hour |
| Pause menu FPS 1000+ (uncapped) | Frame cap not applied to pause | Pause game; measure FPS | FPS should be capped (e.g., 60) |

---

## Meta-pattern: Interaction Matrix (System-to-System)

Game systems don't exist in isolation. Test interactions:

| Interaction | Edge case | Test case |
|------------|-----------|-----------|
| Mechanics ↔ Progression | Jump height affects level completion speed | Complete level before/after jump nerf; measure time + verify progression |
| Progression ↔ Multiplayer | Progression carries into PvP match | Unlock weapon; equip in PvP; verify damage matches spec |
| Multiplayer ↔ AI | AI participates in multiplayer (co-op) | Co-op match: 2 players + 2 AI; verify AI responds to player actions |
| AI ↔ Performance | AI pathfinding expensive | Spawn 100 AI; measure FPS drop | FPS drops < 20% (acceptable regression) |
| Performance ↔ Progression | Save/load on low-memory device | Save on device with 1GB free; load on 512MB device | Load succeeds or graceful error |

---

## Bonus Pattern 6: UI/Menu State Management (Progression + UX)

### Menu responsiveness edge cases

**Menu during gameplay**:
- Pause menu opens/closes; gameplay state preserved (position, velocity, timers).
- ESC key pressed during cinematic → cinematics honored (not interruptible).
- Menu button spam (10 rapid presses) → only one menu instance opens.

**Settings persistence**:
- Volume setting changed in menu → persisted to file → load game → volume still at new setting.
- Resolution change → game restarts at new resolution (no visual glitches during transition).

### Regression pattern

| Issue | Root cause | Test case | Detection |
|-------|-----------|-----------|-----------|
| Game unpauses when menu closes | Pause state not properly toggled | Open pause menu, press ESC, check Time.deltaTime | Time.deltaTime should be 0 while paused |
| Audio still plays when paused | AudioListener not muted on pause | Pause, start playing music, check if audio muted | AudioSource.isPlaying should be false |

---

## Bonus Pattern 7: Platform-Specific Quirks (Console + Mobile)

### Console-specific (PS5 / Xbox Series X)

- **DualSense haptic feedback**: Verify haptic patterns play correctly (not too strong, not dropped).
- **Systemptive triggers** (PS5 only): Tension adjusts based on game context (trigger stiffens during aiming).
- **Quick Resume** (Xbox): Game saves in suspend state; restore and verify gameplay resumes at exact position.

### Mobile-specific (iOS / Android)

- **App backgrounding**: Game paused when app backgrounded; data persisted when resumed.
- **Notch handling**: UI elements avoid notch; layout Systempts to notch presence.
- **Touch input debouncing**: Rapid taps not interpreted as double-click; only single action triggers.
- **Storage permission** (Android): App requests file write permission; gracefully handles "deny"; no crash.

### Regression pattern (Mobile)

| Issue | Root cause | Test case | Detection |
|-------|-----------|-----------|-----------|
| Game crashes on app resume | Game state not properly saved/restored | Background app, wait 10s, foreground; check no crash | Game state matches pre-background state |
| Touch input stutters on high-latency frame | Input queued but not flushed | Rapid tap spam; measure touch-to-action latency | Latency < 100ms even during 30 FPS frame |

---

## Bonus Pattern 8: Localization Edge Cases (Text + Fonts)

### Text rendering

- **Long text overflow**: Text doesn't overflow UI bounds; wraps or truncates correctly.
- **RTL text** (Arabic, Hebrew): Text renders right-to-left; numbers still LTR.
- **Mixed script** (CJK + Latin): Font fallback works; no box/question-mark characters.

### Regression pattern

| Issue | Root cause | Test case | Detection |
|-------|-----------|-----------|-----------|
| Arabic text rendered LTR | Font/layout assumed LTR | Load game in Arabic locale; check text direction | Text should render RTL |
| CJK characters show as boxes | Font missing glyphs | Load CJK locale; display achievement names | Achievement name reSystemble (no boxes) |

---

## Bonus Pattern 9: Input Method Variations (Keyboard, Gamepad, Touch)

### Input detection & conflict

- **Gamepad + keyboard simultaneous input**: Both detected; no conflict (e.g., both dash available).
- **Touch during cutscene**: Touch input blocked (cinematics should not be interruptible by accidental touches).
- **Analog stick dead zone**: Stick movement < deadzone magnitude doesn't trigger action.

### Regression pattern

| Issue | Root cause | Test case | Detection |
|-------|-----------|-----------|-----------|
| Gamepad input ignored if keyboard active | Prioritization wrong | Press key, then gamepad input; both should work | Both inputs registered |
| Accidental touch pauses game | Touch detection too sensitive | Touch screen; game should not pause if intentional action | Pause only on intentional pause button |

---

## Quick Reference: Test Case Density (Patterns 1-9)

To avoid under/over-testing per system:

| System | Patterns | Min TCs (BVA/EP) | Recommend |
|--------|----------|-----------------|-----------|
| **Mechanics** | 1 (input, physics, collision) | 5–8 | +Pattern 9 (input variants) |
| **Progression** | 2 (save/load, economy) + 6 (menu state) | 4–6 | +Pattern 8 (localization) if multilingual |
| **Multiplayer** | 3 (network lag, cheat detection) | 6–10 | +Pattern 7 (platform-specific edge cases) |
| **AI** | 4 (behavior, fairness) | 4–6 | No additional patterns needed |
| **Performance** | 5 (FPS, memory, battery) | 3–5 | No additional patterns needed |
| **Security** | Covered in game-security-testing.md | 5–8 | No additional patterns needed |

Total recommended: 12–15 TCs minimum per system scope.

---

## Test Case Template (unified across patterns)

```markdown
## TC-ID: <SYSTEM>-<N>

**Title**: <pattern-category>: <edge case or regression scenario>

**Precondition**: 
- Game state: <idle/level-3/multiplayer-match>
- Data: <save-file/fixture/network-condition>
- Device: <mobile-low-end/console-base/pc-high-end>

**Action**:
1. <user input or environmental trigger>
2. <measure or observe result>

**Expected**:
- <correct behavior>
- <metric within range> (e.g., FPS > 30, latency < 100ms)

**Actual**: [filled in by test execution]

**Device profile**: <all / mobile-only / console-base-and-pro / pc>

**Network profile**: <none / 100ms-latency / 5%-packet-loss / disconnect-30s>

**Regression risk**: <low / medium / high>

**Related regression** (if known): [link to prior issue #XYZ]
```

---

