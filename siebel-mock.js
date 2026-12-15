/**
 * Minimal mock of the Siebel Open UI globals, enough to unit test helpers.js outside Siebel.
 * It mimics the API shapes the helpers rely on; it does not prove Siebel behaves the same.
 */

/** Simple PropertySet stand-in */
function PropertySet() { this.props = {}; this.children = []; this.iter = []; }
PropertySet.prototype.SetProperty = function (k, v) { this.props[k] = v; };
PropertySet.prototype.GetProperty = function (k) { return this.props[k]; };
PropertySet.prototype.GetFirstProperty = function () { this.iter = Object.keys(this.props); return this.iter.shift(); };
PropertySet.prototype.GetNextProperty = function () { return this.iter.shift(); };
PropertySet.prototype.AddChild = function (c) { this.children.push(c); };
PropertySet.prototype.GetChildCount = function () { return this.children.length; };
PropertySet.prototype.GetChild = function (i) { return this.children[i]; };

/**
 * Fake presentation model.
 * @param {Object} opts   Initial Get() values: GetRecordSet, GetSelection, GetControls, GetFullId
 * @param {Object} [handlers] ExecuteMethod handlers by method name
 */
function createPM(opts, handlers) {
  var state = Object.assign({ GetRecordSet: [], GetSelection: 0, GetControls: {}, GetFullId: "1" }, opts);
  handlers = handlers || {};
  var pm = {
    calls: [], bindings: {}, methods: {},
    Get: function (k) { return state[k]; },
    ExecuteMethod: function (name) {
      var args = Array.prototype.slice.call(arguments, 1);
      pm.calls.push({ name: name, args: args });
      if (handlers[name]) return handlers[name].apply(null, args);
      return name === "CanInvokeMethod" ? true : undefined;
    },
    AttachPMBinding: function (prop, fn, cfg) { pm.bindings[prop] = { fn: fn, cfg: cfg }; },
    AddMethod: function (name, fn, cfg) { (pm.methods[name] = pm.methods[name] || []).push({ fn: fn, cfg: cfg }); },
    lastCall: function (name) {
      return pm.calls.filter(function (c) { return c.name === name; }).pop();
    }
  };
  return pm;
}

/** Fake control with a name and DOM input name */
function createControl(name, inputName) {
  return { GetName: function () { return name; }, GetInputName: function () { return inputName || ("s_" + name); } };
}

/**
 * Install globals. Returns handles for assertions.
 * @param {Object} [cfg] { services: {name: svcObj}, activeApplets: {name: pm}, activeApplet: pm }
 */
function install(cfg) {
  cfg = cfg || {};
  var logs = [];
  var ui = { busyCalls: 0, freeCalls: 0, Busy: function () { ui.busyCalls++; }, Free: function () { ui.freeCalls++; } };
  var popupPM = createPM({});

  global.SiebelAppFacade = {};
  global.SiebelJS = {
    Log: function (m) { logs.push(m); },
    Namespace: function (path) {
      var parts = path.split("."), o = global;
      parts.forEach(function (p) { o[p] = o[p] || {}; o = o[p]; });
    },
    Dependency: function () { return { get: function (k) { return k; } }; }
  };
  global.SiebelApp = {
    S_App: {
      NewPropertySet: function () { return new PropertySet(); },
      GetActiveView: function () {
        return {
          GetName: function () { return "Mock View"; },
          GetApplet: function (n) { var pm = (cfg.applets || {})[n]; return pm ? { GetPModel: function () { return pm; } } : null; },
          GetActiveApplet: function () { return cfg.activeApplet ? { GetPModel: function () { return cfg.activeApplet; } } : null; }
        };
      },
      GetService: function (n) { return (cfg.services || {})[n] || null; },
      GetProfileAttr: function (n) { return (cfg.profile || {})[n]; },
      GetPopupPM: function () { return popupPM; },
      uiStatus: ui
    }
  };

  var factory;
  global.define = function (name, deps, f) { factory = f; };
  return { logs: logs, ui: ui, popupPM: popupPM, getFactory: function () { return factory; } };
}

module.exports = { install: install, createPM: createPM, createControl: createControl, PropertySet: PropertySet };
