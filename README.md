# Siebel Open UI Helpers

A small AMD module that removes repetitive boilerplate from Siebel Open UI presentation models (PM) and physical renderers (PR). Shorter code, fewer null checks, easier reading.

## Files

| File | Purpose |
|---|---|
| `helpers.js` | The helper library (`SiebelAppFacade.Helpers`) |
| `helpers-example.js` | A working PM showing every helper in use |
| `README.md` | This document |

## Installation

1. Copy `helpers.js` to `siebel/custom/helpers.js` on the web server (under the Open UI `scripts` folder).
2. Register it in the manifest:
   - Administration > Manifest Files: add `siebel/custom/helpers.js` (type: JS).
   - Add it to a UI Name under Manifest Expressions if you want it loaded on specific applets or views.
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

## API reference

### Logging
| Function | Description |
|---|---|
| `H.log(msg, data?)` | Writes to `SiebelJS.Log` when `DEBUG` is true. `data` is JSON-stringified. |

### Access
| Function | Description |
|---|---|
| `H.view()` | Active view |
| `H.applet(name?)` | Named applet, or the active applet if omitted |
| `H.pm(appletName?)` | Presentation model of the applet, or `null` |
| `H.control(pm, name)` | Control object by name |

### Data
| Function | Description |
|---|---|
| `H.record(pm)` | Current record as `{ field: value }` |
| `H.records(pm)` | Array of records on the current page |
| `H.field(pm, name, fallback?)` | Field value of the current record, with fallback (default `""`) |
| `H.setValue(pm, controlName, value)` | Sets a control value on the active record |

### Methods
| Function | Description |
|---|---|
| `H.canInvoke(pm, method)` | Boolean wrapper for `CanInvokeMethod` |
| `H.invoke(pm, method, input?)` | Invokes the method if allowed. `input` is a plain object. |

### PropertySets
| Function | Description |
|---|---|
| `H.toPS(obj)` | Object to PropertySet. Nested objects become child PropertySets. |
| `H.fromPS(ps)` | PropertySet to object. Children are returned in `_children`. |

### Business services
| Function | Description |
|---|---|
| `H.callBS(service, method, input)` | Async call that returns a Promise resolving to a plain object |

### Queries
| Function | Description |
|---|---|
| `H.query(pm, criteria)` | Runs `NewQuery`, sets each criteria field, then `ExecuteQuery` |

### PM events
| Function | Description |
|---|---|
| `H.onChange(pm, prop, fn, ctx?)` | Attach a PM property binding |
| `H.after(pm, method, fn, ctx?)` | Run after a method executes |
| `H.before(pm, method, fn, ctx?)` | Run before a method. Return `false` to cancel. |

### DOM
| Function | Description |
|---|---|
| `H.$control(pm, name)` | jQuery element of a control's input |
| `H.$applet(pm)` | jQuery element of the applet container |
| `H.show($el, bool)` | Show or hide an element |
| `H.readonly($el, bool)` | Toggle read-only state and class |

### Utility
| Function | Description |
|---|---|
| `H.profile(attr)` | Wrapper for `GetProfileAttr` |
| `H.debounce(fn, ms?)` | Debounce a function (default 300ms) |

## Notes and caveats

- **Version differences:** `AddMethod`, `AttachPMBinding` and `InvokeMethod` signatures vary between Innovation Pack releases. Test on your version, especially the cancel behavior of `H.before`.
- **Placeholders:** field, control and applet names in the example are samples. Replace them with your own.
- **Production:** set `DEBUG = false` at the top of `helpers.js` to silence logging.
- **`H.pm()` can return `null`** if the applet is not in the active view. Check before use when targeting other applets.
- **DOM helpers** should be called from `ShowUI` or later, once the applet is rendered.

## Extending

Add your own functions to the `H` object in `helpers.js`, keeping each one small and single-purpose. Suggested additions: popup and dialog wrappers, list row selection, drilldown handling, and LOV lookups.
