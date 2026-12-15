/**
 * Siebel Open UI helpers
 * Place in: siebel/custom/helpers.js
 * Use:      define("siebel/custom/MyPR", ["siebel/custom/helpers"], function (H) { ... });
 */
if (typeof SiebelAppFacade.Helpers === "undefined") {
  SiebelJS.Namespace("SiebelAppFacade.Helpers");

  define("siebel/custom/helpers", [], function () {
    var DEBUG = true;
    var app = function () { return SiebelApp.S_App; };

    var H = SiebelAppFacade.Helpers = {

      /* ---------- Logging ---------- */
      log: function (msg, data) {
        if (DEBUG) SiebelJS.Log("[Helpers] " + msg + (data !== undefined ? " " + JSON.stringify(data) : ""));
      },

      /* ---------- View / Applet / PM access ---------- */
      view: function () { return app().GetActiveView(); },

      applet: function (name) {
        var v = H.view();
        return name ? v.GetApplet(name) : v.GetActiveApplet();
      },

      pm: function (appletName) {
        var a = H.applet(appletName);
        return a ? a.GetPModel() : null;
      },

      /* ---------- Controls & records ---------- */
      control: function (pm, name) { return pm.Get("GetControls")[name]; },

      /** Current record as { fieldName: value } */
      record: function (pm) {
        var rs = pm.Get("GetRecordSet") || [];
        return rs[pm.Get("GetSelection")] || {};
      },

      /** All records of the applet's current page */
      records: function (pm) { return pm.Get("GetRecordSet") || []; },

      /** Field value of current record (fallback if missing) */
      field: function (pm, fieldName, fallback) {
        var v = H.record(pm)[fieldName];
        return v === undefined || v === null ? (fallback === undefined ? "" : fallback) : v;
      },

      /** Set a control's value on the active record */
      setValue: function (pm, controlName, value) {
        return pm.ExecuteMethod("SetActiveControlValue", H.control(pm, controlName), value);
      },

      /* ---------- Methods ---------- */
      canInvoke: function (pm, method) { return !!pm.ExecuteMethod("CanInvokeMethod", method); },

      /** Invoke applet method if allowed. input can be a plain object. */
      invoke: function (pm, method, input) {
        if (!H.canInvoke(pm, method)) { H.log("Cannot invoke " + method); return false; }
        return pm.ExecuteMethod("InvokeMethod", method, input ? H.toPS(input) : null, false);
      },

      /* ---------- PropertySet <-> Object ---------- */
      toPS: function (obj) {
        var ps = app().NewPropertySet();
        Object.keys(obj || {}).forEach(function (k) {
          var v = obj[k];
          if (v !== null && typeof v === "object") ps.AddChild(H.toPS(v));
          else ps.SetProperty(k, v);
        });
        return ps;
      },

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

      /* ---------- Business Service (Promise based) ---------- */
      callBS: function (service, method, input) {
        return new Promise(function (resolve, reject) {
          try {
            var svc = app().GetService(service);
            if (!svc) return reject(new Error("Service not found: " + service));
            svc.InvokeMethod(method, H.toPS(input), {
              async: true,
              selfbusy: true,
              cb: function (ret, out) { resolve(H.fromPS(out)); },
              errcb: function () { reject(new Error(service + "." + method + " failed")); }
            });
          } catch (e) { reject(e); }
        });
      },

      /* ---------- Queries ---------- */
      /** query(pm, { Status: "Open", Type: "Call" }) */
      query: function (pm, criteria) {
        pm.ExecuteMethod("InvokeMethod", "NewQuery", null, false);
        Object.keys(criteria).forEach(function (c) { H.setValue(pm, c, criteria[c]); });
        pm.ExecuteMethod("InvokeMethod", "ExecuteQuery", null, false);
      },

      /* ---------- PM events ---------- */
      /** Run fn whenever a PM property changes. */
      onChange: function (pm, prop, fn, ctx) {
        pm.AttachPMBinding(prop, fn, { scope: ctx || pm });
      },

      /** Run fn after a method runs (e.g. "InvokeMethod", "NewRecord"). */
      after: function (pm, method, fn, ctx) {
        pm.AddMethod(method, fn, { sequence: false, scope: ctx || pm });
      },

      /** Run fn before a method; return false from fn to cancel it. */
      before: function (pm, method, fn, ctx) {
        pm.AddMethod(method, fn, { sequence: true, scope: ctx || pm, override: false });
      },

      /* ---------- DOM ---------- */
      /** jQuery element for a control's input */
      $control: function (pm, controlName) {
        var c = H.control(pm, controlName);
        return c ? $("[name='" + c.GetInputName() + "']") : $();
      },

      /** jQuery element for the whole applet */
      $applet: function (pm) { return $("#s_" + pm.Get("GetFullId") + "_div"); },

      show: function ($el, visible) { $el.toggle(!!visible); return $el; },
      readonly: function ($el, flag) { return $el.prop("readonly", !!flag).toggleClass("readonly", !!flag); },

      /* ---------- Misc ---------- */
      profile: function (attr) { return app().GetProfileAttr(attr); },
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
