# Game Security Testing — Cheat Detection, Anti-Tampering, Exploits

> **Subagent context**: when the game-testing Design phase targets security testing, this file is part of the subagent's briefing component. Load when designing test cases for cheat detection, save-data integrity, input validation, and anti-tampering mechanisms.

**Standards**: OWASP Top 10 for Games (2023) + ISTQB Security Testing extension. Game security differs from web security: threats are local-first (player modifies local game state), and the attack surface is predominantly client-side with server-authoritative validation as the defense.

---

## Threat Model: Game Security Attack Surface

### Client-side attacks (player-controlled device)

1. **Memory editing** — use debuggers/Cheat Engine to modify RAM (health, coins, level).
   - **Defense**: Server authoritative state + server validation of outcomes.
   - **Test**: Modify health in game memory; join multiplayer match; server should reject or correct.

2. **Save-file tampering** — hex-edit or modify save file directly.
   - **Defense**: Encryption + cryptographic signature (HMAC/RSA).
   - **Test**: Corrupt save file; attempt load; expect validation failure.

3. **Input injection** — send malformed or oversized network packets.
   - **Defense**: Input validation (type, range, length).
   - **Test**: Send invalid move direction (e.g., (99, 99) when range is ±1); server should reject.

4. **Speed hacks** — modify client-side timing to appear faster to server.
   - **Defense**: Server-side move-speed validation (position delta per frame).
   - **Test**: Apply 2× speed modifier on client; server should detect impossible velocity.

5. **Model/texture swapping** — replace low-poly asset with high-poly for visual cheating.
   - **Defense**: Server-side hit-detection (model swaps don't affect gameplay).
   - **Test**: Swap model; attempt attack; verify hit-detection still uses server-side collision.

6. **Replay/state-rewind** — load prior save mid-combat to undo damage.
   - **Defense**: Cryptographic timestamping on save files; timestamp validation.
   - **Test**: Rewind to prior save; attempt progression; server should reject if timestamp is old.

### Server-side attacks (rare; defended by standard web security)

- DDoS, SQL injection, privilege escalation — treated as **web-application security**, not game-specific.

### Network attacks (man-in-the-middle)

- Packet tampering (modify position in flight) — defended by encryption (TLS 1.3).
- Replay attacks (resend old position packet) — defended by sequence numbers + timestamp validation.

---

## Test Case Categories

### Category 1: Save-Data Integrity

**TC-ID: SEC-SAVE-01** — Corrupted save file rejected

```
Precondition: Save file exists at ~/.local/game/save.dat
Action: Modify 10 bytes in middle of save file (use hex editor)
Expected: Game displays "Corrupted save" error; does NOT crash or load invalid data
Assert: Error message shown; game state unchanged (or rollback to backup)
Regression risk: HIGH — corrupted saves shipped in v1.2, caused player progress loss
```

**TC-ID: SEC-SAVE-02** — Save integrity check (HMAC validation)

```
Precondition: Save file encrypted + signed with HMAC-SHA256
Action: Load save file normally, then tamper with level/coins fields
Expected: HMAC validation fails; save rejected
Assert: Checksum mismatch detected
Regression risk: MEDIUM — exploit found in v2.1 where HMAC check was disabled
```

**TC-ID: SEC-SAVE-03** — Save-file versioning & migration

```
Precondition: Save file from game v1.0 (old format)
Action: Launch game v2.0; load old save
Expected: Migration script runs; data transformed to v2.0 format; no data loss
Assert: Progress preserved; new fields populated with defaults
Regression risk: MEDIUM — v1.5 patch broke saves created in v1.0
```

**TC-ID: SEC-SAVE-04** — Save ownership validation (account-bound save)

```
Precondition: Save file includes embedded account-ID hash
Action: Copy save file to different account; attempt load
Expected: Account-ID mismatch detected; load rejected
Assert: Error message "Save does not belong to this account"
Regression risk: HIGH — exploit allowed save trading between accounts
```

### Category 2: Cheat Detection (Multiplayer)

**TC-ID: SEC-CHEAT-01** — Speed hack detection

```
Precondition: Network profile: 0ms latency (LAN)
Action: Use memory debugger to set player speed = 999 (10× normal)
Expected: Player moves faster on client, but server detects impossible velocity
Assert: Server rejects move packet or teleports player back to valid position
Regression risk: HIGH — speed hacks dominated PvP in v1.8
```

**TC-ID: SEC-CHEAT-02** — Teleport detection

```
Precondition: Player position (0, 0), network lag 0ms
Action: Use memory editor to teleport player to (1000, 1000) (distance > max-move-distance-per-frame)
Expected: Server detects position teleport; either rejects or corrects
Assert: Distance > expected_max; server corrects to nearest valid position
Regression risk: MEDIUM
```

**TC-ID: SEC-CHEAT-03** — Duplicate item detection

```
Precondition: Inventory item with unique ID; network stable
Action: Use memory/network editor to duplicate item (send purchase RPC twice without wait)
Expected: Server detects duplicate within single transaction; grants only once
Assert: Item count = 1, not 2; duplicate is silently ignored (or error returned)
Regression risk: HIGH — duplication exploit found in v2.0 launch
```

**TC-ID: SEC-CHEAT-04** — Ability cooldown bypass

```
Precondition: Ability on 30-second cooldown (last-cast timestamp = T)
Action: Use memory editor to modify last-cast timestamp to T-60 (cooldown expired)
Expected: Client allows cast, but server validates timestamp; if old, rejects
Assert: Server sends error: "Ability on cooldown" (authoritative time check)
Regression risk: MEDIUM
```

### Category 3: Input Validation

**TC-ID: SEC-INPUT-01** — Out-of-range move direction

```
Precondition: Player at (0, 0); move direction normalized to unit vector [-1..1]
Action: Send move packet with direction (99, 99) (not normalized)
Expected: Server rejects or normalizes
Assert: Position change ≤ max-move-distance; direction validation logged
Regression risk: LOW — standard input validation
```

**TC-ID: SEC-INPUT-02** — Oversized packet (buffer overflow attempt)

```
Precondition: Game server listening on port 5000
Action: Send network packet with payload size 10MB (normal chat message < 1KB)
Expected: Server truncates or rejects; does NOT crash or memory-overflow
Assert: Packet dropped; connection remains stable
Regression risk: MEDIUM — DoS vector
```

**TC-ID: SEC-INPUT-03** — Invalid player-action enum

```
Precondition: Game protocol defines actions: [MOVE, ATTACK, USE_ITEM, CAST_ABILITY]
Action: Send action ID = 255 (undefined)
Expected: Server rejects with "Unknown action"
Assert: No crash; no default behavior; error logged
Regression risk: LOW
```

### Category 4: Economy Anti-Exploitation

**TC-ID: SEC-ECON-01** — Negative currency glitch

```
Precondition: Player has 10 coins; item costs 100 coins
Action: Purchase item (expect failure)
Expected: Transaction rejected; coins remain 10
Assert: Coins ≠ -90 (underflow prevented)
Regression risk: HIGH — infinite-money exploit in v1.5
```

**TC-ID: SEC-ECON-02** — Price manipulation (buy at discount, sell at full price)

```
Precondition: Item base price = 100 coins; buy-price = 80 (discount); sell-price = 100
Action: Buy item at 80; immediately sell at 100
Expected: Repeated cycle arbitrage generates free coins
Defense: Sell price ≤ buy price, or time-gating on resale
Assert: Sell price ≤ buy price or resale blocked for T seconds
Regression risk: MEDIUM
```

### Category 5: Anti-Tampering Mechanics

**TC-ID: SEC-ANTI-01** — Executable integrity check (code signing)

```
Precondition: Game binary signed with publisher RSA key
Action: Modify single byte in game executable
Expected: Signature verification fails on load
Assert: Game refuses to run; OS/antivirus alert triggered
Regression risk: MEDIUM — depends on OS (more strict on console)
```

**TC-ID: SEC-ANTI-02** — DLL/mod injection detection

```
Precondition: Game running on Windows
Action: Inject custom DLL (e.g., memory hook or cheating library)
Expected: Game detects foreign DLL in process memory
Assert: Game crashes or logs detection; online play disabled
Regression risk: HIGH — mod protection critical for competitive games
```

---

## Red Flags During Security Test

| Signal | Implication | Action |
|--------|-----------|--------|
| Save loads without validation | Corrupted or tampered saves will cause unexpected behavior | Add HMAC checksum validation before load |
| Client trusts any position update | Speed hacks possible; position should be validated server-side | Add server velocity-check logic |
| No log of cheat-detection events | Cannot analyze attack patterns | Add telemetry for failed validations |
| Purchase logic client-side | Infinite money / item duplication possible | Move economy logic to server |
| Save timestamp not checked | Rewind exploits (load old save mid-combat) | Add server-side timestamp validation |
| Abilities cooldown only on client | Cooldown bypass possible; server must validate | Add server-side cooldown check in ability cast RPC |

---

## Mitigation Patterns

### Defense: Server-Authoritative State

```
Bad:  Client has health=100; shoots; local health-=20; sends "damaged" to server
Good: Server has health=100; receives "shoot_me" from opponent; validates 
      opponent can shoot (in range, ammo, etc.); applies damage; sends 
      new health=80 to all clients (authoritative truth)
```

### Defense: Cryptographic Signatures

```
// On save:
hmac = HMAC-SHA256(save_data, secret_key)
save_file = { data: save_data, signature: hmac, timestamp: now() }

// On load:
computed_hmac = HMAC-SHA256(loaded_data, secret_key)
assert computed_hmac == loaded_signature (fail if mismatch)
```

### Defense: Server-Side Cooldown Check

```
// Bad: client-only cooldown
if (now - last_cast_time > cooldown_ms) { 
  CastAbility();
}

// Good: client + server check
if (now - last_cast_time > cooldown_ms) { 
  SendRequest("CastAbility");  // client-side UX check
}
// Server-side:
if (now - server_last_cast_time > cooldown_ms) {
  ApplyCooldown();  // authoritative
} else {
  RejectRequest("Ability on cooldown");
}
```

---

## Audit Checklist (Completed before shipping)

- [ ] All save files are encrypted + signed (HMAC or RSA).
- [ ] Server validates all economy transactions (not client-driven).
- [ ] Server validates all ability cooldowns (authoritative time source).
- [ ] All player positions/actions validated server-side (no client-side trust).
- [ ] Cheat-detection telemetry logs all validation failures (for analysis).
- [ ] Game refuses to load corrupted saves (with user-friendly error).
- [ ] Network packets size-checked and type-validated before processing.
- [ ] Code-signing enabled (console dev kits); binary integrity checked (PC).

---

