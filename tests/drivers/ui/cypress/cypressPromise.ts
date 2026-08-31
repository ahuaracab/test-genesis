/// <reference types="cypress" />

/**
 * Layer 3 (framework-specific), shared plumbing for every other file in this adapter.
 *
 * CONFIRMED FINDING (verified by running real specs against a live browser, not just
 * type-checked): a `cy` command is not a `Promise` — it is a description pushed onto
 * Cypress's internal command queue, drained on Cypress's own schedule. `cypressChainToPromise()`
 * bridges a single `cy...` chain into something `await`-compatible by returning the chain's
 * own `Chainable` object (cast to `Promise<T>` for the `UiDriver` contract) rather than
 * wrapping it in a separately-constructed Promise — a wrapped `new Cypress.Promise(...)`
 * whose executor calls a `cy` command only runs correctly when Cypress's queue is immediately
 * free, and deadlocks (`cy.then() timed out ... returned a promise that never resolved`) when
 * invoked from inside another command's `.then()` callback, which is the normal case here.
 *
 * That fixes a SINGLE bridged command. It does NOT fix a `UiDriver` method — or a Business
 * Component's own `async` method — that `await`s more than one bridged command in sequence.
 * Verified directly: `async function f() { await driver.goto(x); await driver.currentUrl(); }`
 * loses the return value every time (the outer `.then()` receiving the result of `f()` gets
 * `undefined`), while the equivalent written as explicit chaining —
 * `cy.wrap(null).then(() => driver.goto(x)).then(() => driver.currentUrl()).then(url => ...)` —
 * passes reliably, every time. This matches Cypress's own documented guidance against using
 * `async`/`await` with `cy` commands: the queue's "a `.then()` callback returned a `Chainable`,
 * continue draining for it" auto-detection fires correctly at each `.then()` hop written
 * explicitly, but does not survive being resumed through native `async`/`await`'s microtask
 * scheduling once more than one such resumption is involved.
 *
 * Practical consequence for anyone writing a Business Component used with this adapter: a
 * method that calls more than one `this.driver.*` operation must chain them with `.then()`
 * (return the next call from inside the previous one's callback), not with sequential
 * `await this.driver.x(); await this.driver.y();` — the latter is exactly the pattern that
 * silently drops the final value. A method with exactly one driver call is safe either way.
 */
export function cypressChainToPromise<T>(buildChain: () => Cypress.Chainable<T>): Promise<T> {
  return buildChain() as unknown as Promise<T>;
}
