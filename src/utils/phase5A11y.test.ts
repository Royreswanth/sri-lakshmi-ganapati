import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { shouldHandleBackKey } from "../hooks/usePageBack.ts";
import {
  pushDialogStack,
  popDialogStack,
  isTopmostDialog,
} from "../hooks/useDialogA11y.ts";

describe("Phase 5 — Navigation & Dialog Accessibility Layering", () => {
  it("shouldHandleBackKey ignores Escape when already consumed by a dialog", () => {
    assert.equal(
      shouldHandleBackKey({ key: "Escape", defaultPrevented: true }, true, true),
      false
    );
  });

  it("shouldHandleBackKey allows Escape only when enabled, unconsumed, and canGoBack", () => {
    assert.equal(shouldHandleBackKey({ key: "Escape" }, true, true), true);
    assert.equal(shouldHandleBackKey({ key: "Escape" }, false, true), false);
    assert.equal(shouldHandleBackKey({ key: "Escape" }, true, false), false);
    assert.equal(shouldHandleBackKey({ key: "Enter" }, true, true), false);
  });

  it("dialog stack lets only the topmost nested dialog handle Escape/Tab", () => {
    const outer = Symbol("outer-dialog");
    const inner = Symbol("inner-dialog");

    pushDialogStack(outer);
    assert.equal(isTopmostDialog(outer), true);
    assert.equal(isTopmostDialog(inner), false);

    // Nested modal opens on top
    pushDialogStack(inner);
    assert.equal(isTopmostDialog(outer), false);
    assert.equal(isTopmostDialog(inner), true);

    // Duplicate push is idempotent
    pushDialogStack(inner);
    popDialogStack(inner);
    assert.equal(isTopmostDialog(outer), true);
    assert.equal(isTopmostDialog(inner), false);

    popDialogStack(outer);
    assert.equal(isTopmostDialog(outer), false);
  });
});
