# Siebel Open UI Helpers

A small AMD module that removes repetitive boilerplate from Siebel Open UI presentation models (PM) and physical renderers (PR). Shorter code, fewer null checks, easier reading.

**Version:** 1.1.0 (see the changelog at the top of `helpers.js`)

## Files

| File | Purpose |
|---|---|
| `helpers.js` | The helper library (`SiebelAppFacade.Helpers`), with JSDoc on every function |
| `helpers.min.js` | Minified build for production |
| `helpers-example.js` | A working PM that uses every helper |
| `tests/siebel-mock.js` | Mock of `SiebelApp`, `SiebelJS` and a fake PM, for testing outside Siebel |
| `tests/helpers.test.js` | Jest test suite (41 tests) |
| `package.json` | Scripts for testing and building |
| `README.md` | This document |

## Installation

1. Copy `helpers.min.js` (or `helpers.js` while developing) to `siebel/custom/helpers.js` on the web server.
2. Register it in the manifest:
   - Administration > Manifest Files: add `siebel/custom/helpers.js` (type: JS).
   - Add it to a UI Name under Manifest Expressions to load it on specific applets or views.
3. Add it as a dependency in your own PM or PR:

```javascript
define("siebel/custom/MyPM", ["siebel/custom/helpers", "siebel/pmodel"], function (H) {
  // use H.* here
});
```

4. Clear the browser cache and reload.

## Before and after

```javascript
// Before
var pm = SiebelApp.S_App.GetActiveView().GetApplet("Contact Form Applet").GetPModel();
var rs = pm.Get("GetRecordSet");
var email = rs[pm.Get("GetSelection")]["Email"] || "";

// After
var pm = H.pm("Contact Form Applet");
var email = H.field(pm, "Email");
```

## Debug logging

Logging is off by default. Turn it on any of these ways:

| Method | Scope |
|---|---|
| `H.setDebug(true)` in the browser console | Persists in `localStorage` until `H.setDebug(false)` |
| Add `?helpersDebug=1` to the URL | That page load |
| Set profile attribute `HelpersDebug` to `Y` | Per user or session, set server-side |

`H.error()` and `H.attempt()` failures are always logged.

## API reference

### Logging and safety
| Function | Description |
|---|---|
| `H.log(msg, data?)` | Debug log, active only when debug is on |
| `H.error(msg)` | Always logs |
| `H.setDebug(bool)` | Toggle debug; persisted |
| `H.attempt(fn, fallback?)` | Runs `fn`; on error logs and returns `fallback` |

### Access
| Function | Description |
|---|---|
| `H.view()` | Active view |
| `H.applet(name?)` | Named or active applet |
| `H.pm(appletName?)` | Presentation model, or `null` |
| `H.control(pm, name)` | Control object |

### Records and fields
| Function | Description |
|---|---|
| `H.record(pm)` | Current record as `{ field: value }` |
| `H.records(pm)` | Records on the current page |
| `H.field(pm, name, fallback?)` | Field value with fallback (default `""`) |
| `H.setValue(pm, control, value)` | Set a control value on the active record |

### List applets
| Function | Description |
|---|---|
| `H.selectedIndex(pm)` | Selected row index |
| `H.findRow(pm, field, value)` | Row index by field value, or `-1` |
| `H.selectRow(pm, index)` | Select a row; `false` if the index is invalid |
| `H.selectWhere(pm, field, value)` | Find and select; `true` if found |
| `H.drilldown(pm, control, row?)` | Drill down on a control (default: selected row) |

### Methods
| Function | Description |
|---|---|
| `H.canInvoke(pm, method)` | Boolean wrapper for `CanInvokeMethod` |
| `H.invoke(pm, method, input?)` | Invoke if allowed; `input` is a plain object |
| `H.guard(pm, method, predicate)` | Disables `method` (via `CanInvokeMethod`) while `predicate(pm)` is false |

### PropertySets
| Function | Description |
|---|---|
| `H.toPS(obj)` | Object to PropertySet; nested objects become children |
| `H.fromPS(ps)` | PropertySet to object; children in `_children` |

### Business services
| Function | Description |
|---|---|
| `H.callBS(service, method, input, opts?)` | Promise-based call. Shows the busy indicator and clears it on success or failure. Pass `{ busy: false }` to skip. |
| `H.busy(bool)` | Show or hide the Siebel busy indicator |

### Queries and LOVs
| Function | Description |
|---|---|
| `H.query(pm, criteria)` | `NewQuery`, set each field, `ExecuteQuery` |
| `H.lov(pm, control)` | Best-effort static LOV lookup; `[]` on failure |

### PM events
| Function | Description |
|---|---|
| `H.onChange(pm, prop, fn, ctx?)` | Property binding (e.g. `FieldChange`, `ShowSelection`) |
| `H.after(pm, method, fn, ctx?)` | Run after a method |
| `H.before(pm, method, fn, ctx?)` | Run before a method; return `false` to cancel (sets `returnStructure.CancelOperation`) |

### DOM
| Function | Description |
|---|---|
| `H.$control(pm, name)` | jQuery input element of a control |
| `H.$applet(pm)` | jQuery applet container |
| `H.show($el, bool)` | Show or hide |
| `H.readonly($el, bool)` | Toggle read-only state and class |
| `H.lockFields(pm, names, predicate)` | Read-only controls while `predicate(record)` is true; re-evaluated on record change. Returns `apply()` to call once after render. |

### Popups and notifications
| Function | Description |
|---|---|
| `H.toast(msg, type?, ms?)` | Self-dismissing message; type is `info`, `success`, `warn` or `error`. No CSS required. |
| `H.popup(pm, control, kind?)` | Open the pick (default) or `"mvg"` popup |
| `H.closePopup()` | Close the open popup applet |

### Utility
| Function | Description |
|---|---|
| `H.profile(attr)` | Wrapper for `GetProfileAttr` |
| `H.debounce(fn, ms?)` | Debounce (default 300ms) |
| `H.version` | Library version string |

## Enforcing read-only for real (CanUpdate)

`H.readonly` and `H.lockFields` only change the DOM. A user with dev tools, or another entry point, can still edit the field. For real enforcement:

1. Make the field read-only in Siebel Tools with a **Read Only Field** or **Field Read Only Field** (Calculated) expression, so the server blocks the update.
2. Optionally also override `CanUpdate` in the PM so the UI reflects it natively. Test this on your IP version, as the handler signature differs between releases.

Use the helpers for UI polish and the server-side setting for the actual rule.

## Testing outside Siebel

The `tests` folder contains a mock Siebel environment and a Jest suite.

```bash
npm install
npm test          # runs the 41 tests
npm run build     # produces helpers.min.js with terser
```

To test your own PM logic, import `tests/siebel-mock.js`:

```javascript
var mock = require("./tests/siebel-mock");
var env = mock.install({ services: { MySvc: { InvokeMethod: function (m, ps, cfg) { cfg.cb(true, new mock.PropertySet()); } } } });
var pm = mock.createPM({ GetRecordSet: [{ Id: "1" }], GetSelection: 0 });
```

The mock reproduces the API shapes the helpers rely on. Passing tests show the helpers' logic is correct, not that Siebel behaves identically, so always run a smoke test in a real environment.

## Verify on your Innovation Pack version

These helpers call Siebel APIs that vary by release or are lightly documented. Test them in your environment before relying on them:

| Helper | What to check |
|---|---|
| `before`, `guard` | `returnStructure` is passed as the last argument and `CancelOperation` is honored |
| `callBS` | `errcb` and `selfbusy` are supported by your `InvokeMethod` |
| `busy` | `SiebelApp.S_App.uiStatus.Busy/Free` exist |
| `lov` | `GetStaticLOV` exists and what shape it returns |
| `popup`, `closePopup` | `PHYEVENT_INVOKE_PICK`/`MVG` constants and `ClosePopup` |
| `selectRow`, `drilldown` | `HandleRowSelect` and `OnDrillDown` signatures |
| `query` | Query mode works for your applet type |

## Extending

Add functions to the `H` object in `helpers.js`, keep each small and single-purpose, add JSDoc, and add a test. Bump `version` and add a line to the changelog.
