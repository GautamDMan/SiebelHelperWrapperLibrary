/*!
 * Siebel Open UI Helpers v1.1.0
 * Place in: siebel/custom/helpers.js
 * Use:      define("siebel/custom/MyPR", ["siebel/custom/helpers"], function (H) { ... });
 *
 * Changelog
 *  1.1.0  Added: busy(), list helpers (findRow/selectRow/selectWhere/drilldown),
 *         lov(), toast(), popup()/closePopup(), attempt(), guard(), lockFields(),
 *         configurable debug (setDebug / ?helpersDebug=1 / HelpersDebug profile attr),
 *         JSDoc on every function. callBS shows the busy indicator by default.
 *         Fixed: before() now cancels via returnStructure.CancelOperation.
 *  1.0.0  Initial release.
 */
if (typeof SiebelAppFacade.Helpers === "undefined") {
  SiebelJS.Namespace("SiebelAppFacade.Helpers");

  define("siebel/custom/helpers", [], function () {
    var STORAGE_KEY = "SiebelHelpers.debug";
    var TOAST_COLORS = { info: "#2b6cb0", success: "#2f855a", warn: "#b7791f", error: "#c53030" };
    var app = function () { return SiebelApp.S_App; };

    /** Debug is on if: URL has ?helpersDebug=1, localStorage flag is set, or profile attr HelpersDebug = "Y". */
    function detectDebug() {
      try {
        if (/[?&]helpersDebug=1/.test(window.location.search)) return true;
        if (window.localStorage.getItem(STORAGE_KEY) === "1") return true;
        return app().GetProfileAttr("HelpersDebug") === "Y";
      } catch (e) { return false; }
    }
    var debugOn = detectDebug();

    var H = SiebelAppFacade.Helpers = {

      version: "1.1.0",

      /* ================= Logging & safety ================= */

      /**
       * Log a debug message (only when debug is enabled).
       * @param {string} msg
       * @param {*} [data] Optional value, JSON-stringified.
       */
      log: function (msg, data) {
        if (debugOn) SiebelJS.Log("[Helpers] " + msg + (data !== undefined ? " " + JSON.stringify(data) : ""));
      },

      /**
       * Log an error message (always, regardless of debug flag).
       * @param {string} msg
       */
      error: function (msg) { SiebelJS.Log("[Helpers][ERROR] " + msg); },

      /**
       * Turn debug logging on or off. Persists in localStorage.
       * @param {boolean} flag
       */
      setDebug: function (flag) {
        debugOn = !!flag;
        try {
          if (debugOn) window.localStorage.setItem(STORAGE_KEY, "1");
          else window.localStorage.removeItem(STORAGE_KEY);
        } catch (e) { /* storage unavailable */ }
      },

      /**
       * Run fn; on error log it and return fallback instead of throwing.
       * @param {Function} fn
       * @param {*} [fallback]
       * @returns {*}
       */
      attempt: function (fn, fallback) {
        try { return fn(); }
        catch (e) { H.error(e && e.message ? e.message : String(e)); return fallback; }
      },

      /* ================= View / Applet / PM access ================= */

      /** @returns {Object} Active view. */
      view: function () { return app().GetActiveView(); },

      /**
       * @param {string} [name] Applet name; active applet if omitted.
       * @returns {Object|null}
       */
      applet: function (name) {
        var v = H.view();
        return v ? (name ? v.GetApplet(name) : v.GetActiveApplet()) : null;
      },

      /**
       * @param {string} [appletName] Applet name; active applet if omitted.
       * @returns {Object|null} Presentation model, or null if not found.
       */
      pm: function (appletName) {
        return H.attempt(function () {
          var a = H.applet(appletName);
          return a ? a.GetPModel() : null;
        }, null);
      },

      /**
       * @param {Object} pm
       * @param {string} name Control name.
       * @returns {Object|undefined}
       */
      control: function (pm, name) { return pm.Get("GetControls")[name]; },

      /* ================= Records & fields ================= */

      /**
       * @param {Object} pm
       * @returns {Object} Current record as { field: value }, or {}.
       */
      record: function (pm) {
        var rs = pm.Get("GetRecordSet") || [];
        return rs[pm.Get("GetSelection")] || {};
      },

      /**
       * @param {Object} pm
       * @returns {Object[]} Records of the current page.
       */
      records: function (pm) { return pm.Get("GetRecordSet") || []; },

      /**
       * @param {Object} pm
       * @param {string} fieldName
       * @param {*} [fallback=""] Returned when value is null/undefined.
       * @returns {*}
       */
      field: function (pm, fieldName, fallback) {
        var v = H.record(pm)[fieldName];
        return v === undefined || v === null ? (fallback === undefined ? "" : fallback) : v;
      },

      /**
       * Set a control value on the active record.
       * @param {Object} pm
       * @param {string} controlName
       * @param {*} value
       */
      setValue: function (pm, controlName, value) {
        return pm.ExecuteMethod("SetActiveControlValue", H.control(pm, controlName), value);
      },

      /* ================= List applet helpers ================= */

      /** @returns {number} Index of the selected row. */
      selectedIndex: function (pm) { return pm.Get("GetSelection"); },

      /**
       * Find a row on the current page by field value.
       * @param {Object} pm
       * @param {string} field
       * @param {*} value Compared as strings.
       * @returns {number} Row index, or -1.
       */
      findRow: function (pm, field, value) {
        var rs = H.records(pm);
        for (var i = 0; i < rs.length; i++) {
          if (String(rs[i][field]) === String(value)) return i;
        }
        return -1;
      },

      /**
       * Select a row by index.
       * @param {Object} pm
       * @param {number} index
       * @returns {boolean} False if index is invalid.
       */
      selectRow: function (pm, index) {
        if (index < 0 || index >= H.records(pm).length) return false;
        pm.ExecuteMethod("HandleRowSelect", index, false, false);
        return true;
      },

      /**
       * Find a row by field value and select it.
       * @returns {boolean} True if found and selected.
       */
      selectWhere: function (pm, field, value) { return H.selectRow(pm, H.findRow(pm, field, value)); },

      /**
       * Drill down on a control.
       * @param {Object} pm
       * @param {string} controlName
       * @param {number} [rowIndex] Defaults to the selected row.
       */
      drilldown: function (pm, controlName, rowIndex) {
        return pm.ExecuteMethod("OnDrillDown", controlName, rowIndex === undefined ? pm.Get("GetSelection") : rowIndex);
      },

      /* ================= Methods ================= */

      /** @returns {boolean} Whether the applet method can be invoked. */
      canInvoke: function (pm, method) { return !!pm.ExecuteMethod("CanInvokeMethod", method); },

      /**
       * Invoke an applet method if allowed.
       * @param {Object} pm
       * @param {string} method
       * @param {Object} [input] Plain object, converted to a PropertySet.
       * @returns {*} Method result, or false if not allowed.
       */
      invoke: function (pm, method, input) {
        if (!H.canInvoke(pm, method)) { H.log("Cannot invoke " + method); return false; }
        return pm.ExecuteMethod("InvokeMethod", method, input ? H.toPS(input) : null, false);
      },

      /* ================= PropertySet <-> Object ================= */

      /**
       * @param {Object} obj Nested objects become child PropertySets.
       * @returns {Object} PropertySet
       */
      toPS: function (obj) {
        var ps = app().NewPropertySet();
        Object.keys(obj || {}).forEach(function (k) {
          var v = obj[k];
          if (v !== null && typeof v === "object") ps.AddChild(H.toPS(v));
          else ps.SetProperty(k, v);
        });
        return ps;
      },

      /**
       * @param {Object} ps PropertySet
       * @returns {Object} Plain object; children are in `_children`.
       */
      fromPS: function (ps) {
        if (!ps) return {};
        var out = {}, k = ps.GetFirstProperty();
        while (k) { out[k] = ps.GetProperty(k); k = ps.GetNextProperty(); }
        var n = ps.GetChildCount();
        if (n) {
          out._children = [];
          for (var i = 0; i < n; i++) out._children.push(H.fromPS(ps.GetChild(i)));
        }
        return out;
      },

      /* ================= Business services ================= */

      /**
       * Show or hide the Siebel busy indicator.
       * @param {boolean} on
       */
      busy: function (on) {
        var ui = app().uiStatus;
        if (!ui) return;
        if (on) ui.Busy({ mask: true }); else ui.Free();
      },

      /**
       * Call a business service method asynchronously.
       * @param {string} service
       * @param {string} method
       * @param {Object} [input] Plain object.
       * @param {{busy: boolean}} [opts] Set busy:false to skip the busy indicator.
       * @returns {Promise<Object>} Resolves with the output as a plain object.
       */
      callBS: function (service, method, input, opts) {
        var useBusy = !opts || opts.busy !== false;
        return new Promise(function (resolve, reject) {
          function finish(fn, value) { if (useBusy) H.busy(false); fn(value); }
          try {
            var svc = app().GetService(service);
            if (!svc) return reject(new Error("Service not found: " + service));
            if (useBusy) H.busy(true);
            svc.InvokeMethod(method, H.toPS(input), {
              async: true,
              selfbusy: true,
              cb: function (ret, out) { finish(resolve, H.fromPS(out)); },
              errcb: function () { finish(reject, new Error(service + "." + method + " failed")); }
            });
          } catch (e) { finish(reject, e); }
        });
      },

      /* ================= Queries & LOVs ================= */

      /**
       * Run a query on an applet.
       * @param {Object} pm
       * @param {Object} criteria { controlName: value }
       */
      query: function (pm, criteria) {
        pm.ExecuteMethod("InvokeMethod", "NewQuery", null, false);
        Object.keys(criteria).forEach(function (c) { H.setValue(pm, c, criteria[c]); });
        pm.ExecuteMethod("InvokeMethod", "ExecuteQuery", null, false);
      },

      /**
       * Best-effort static LOV lookup for a control.
       * NOTE: return shape depends on IP version; verify on yours.
       * @returns {Array} LOV entries, or [] on failure.
       */
      lov: function (pm, controlName) {
        return H.attempt(function () {
          return pm.ExecuteMethod("GetStaticLOV", H.control(pm, controlName).GetName()) || [];
        }, []);
      },

      /* ================= PM events & guards ================= */

      /**
       * Run fn whenever a PM property changes.
       * @param {Object} pm
       * @param {string} prop e.g. "FieldChange", "ShowSelection"
       * @param {Function} fn
       * @param {Object} [ctx] `this` for fn; defaults to pm.
       */
      onChange: function (pm, prop, fn, ctx) {
        pm.AttachPMBinding(prop, fn, { scope: ctx || pm });
      },

      /**
       * Run fn after a method executes.
       * @param {Object} pm
       * @param {string} method e.g. "InvokeMethod"
       * @param {Function} fn
       * @param {Object} [ctx]
       */
      after: function (pm, method, fn, ctx) {
        pm.AddMethod(method, fn, { sequence: false, scope: ctx || pm });
      },

      /**
       * Run fn before a method. Return false from fn to cancel the method.
       * @param {Object} pm
       * @param {string} method
       * @param {Function} fn
       * @param {Object} [ctx]
       */
      before: function (pm, method, fn, ctx) {
        var scope = ctx || pm;
        pm.AddMethod(method, function () {
          var args = Array.prototype.slice.call(arguments);
          var rs = args[args.length - 1];   // Siebel passes returnStructure last
          if (fn.apply(scope, args) === false && rs && typeof rs === "object") {
            rs.CancelOperation = true;
            rs.ReturnValue = false;
          }
        }, { sequence: true, scope: scope });
      },

      /**
       * Disable a method (CanInvokeMethod returns false) while predicate(pm) is false.
       * @param {Object} pm
       * @param {string} method
       * @param {function(Object): boolean} predicate
       */
      guard: function (pm, method, predicate) {
        pm.AddMethod("CanInvokeMethod", function (name, rs) {
          if (name === method && !predicate(pm)) {
            rs.CancelOperation = true;
            rs.ReturnValue = false;
          }
        }, { sequence: false, scope: pm });
      },

      /**
       * Make controls read-only whenever the selected record matches predicate.
       * UI-level only; see README for enforcing via CanUpdate.
       * @param {Object} pm
       * @param {string[]} names Control names.
       * @param {function(Object): boolean} predicate Receives the current record.
       * @returns {Function} apply() to run once after the applet renders.
       */
      lockFields: function (pm, names, predicate) {
        function apply() {
          var lock = !!predicate(H.record(pm));
          names.forEach(function (n) { H.readonly(H.$control(pm, n), lock); });
        }
        H.onChange(pm, "ShowSelection", apply);
        return apply;
      },

      /* ================= DOM ================= */

      /** @returns {jQuery} Input element of a control. */
      $control: function (pm, controlName) {
        var c = H.control(pm, controlName);
        return c ? $("[name='" + c.GetInputName() + "']") : $();
      },

      /** @returns {jQuery} Applet container element. */
      $applet: function (pm) { return $("#s_" + pm.Get("GetFullId") + "_div"); },

      /** Show or hide an element. */
      show: function ($el, visible) { $el.toggle(!!visible); return $el; },

      /** Toggle read-only state and the "readonly" class. */
      readonly: function ($el, flag) { return $el.prop("readonly", !!flag).toggleClass("readonly", !!flag); },

      /* ================= Popups & notifications ================= */

      /**
       * Show a self-dismissing message in the top-right corner (no CSS needed).
       * @param {string} msg
       * @param {"info"|"success"|"warn"|"error"} [type="info"]
       * @param {number} [ms=3000]
       * @returns {jQuery}
       */
      toast: function (msg, type, ms) {
        var $t = $("<div class='sh-toast'/>").text(msg).css({
          position: "fixed", top: 20, right: 20, zIndex: 99999, padding: "10px 16px",
          borderRadius: 4, color: "#fff", background: TOAST_COLORS[type] || TOAST_COLORS.info,
          boxShadow: "0 2px 6px rgba(0,0,0,.3)"
        });
        $("body").append($t);
        setTimeout(function () { $t.fadeOut(200, function () { $t.remove(); }); }, ms || 3000);
        return $t;
      },

      /**
       * Open the pick or MVG popup of a control.
       * NOTE: best-effort; verify on your IP version.
       * @param {Object} pm
       * @param {string} controlName
       * @param {"pick"|"mvg"} [kind="pick"]
       */
      popup: function (pm, controlName, kind) {
        return H.attempt(function () {
          var C = SiebelJS.Dependency("SiebelApp.Constants");
          var evt = C.get(kind === "mvg" ? "PHYEVENT_INVOKE_MVG" : "PHYEVENT_INVOKE_PICK");
          return pm.ExecuteMethod("OnControlEvent", evt, H.control(pm, controlName));
        });
      },

      /**
       * Close the currently open popup applet.
       * NOTE: best-effort; verify on your IP version.
       */
      closePopup: function () {
        return H.attempt(function () { return app().GetPopupPM().ExecuteMethod("ClosePopup"); });
      },

      /* ================= Misc ================= */

      /** @returns {string} Profile attribute value. */
      profile: function (attr) { return app().GetProfileAttr(attr); },

      /**
       * @param {Function} fn
       * @param {number} [ms=300]
       * @returns {Function} Debounced fn.
       */
      debounce: function (fn, ms) {
        var t;
        return function () {
          var a = arguments, c = this;
          clearTimeout(t);
          t = setTimeout(function () { fn.apply(c, a); }, ms || 300);
        };
      }
    };

    return H;
  });
}
