/**
 * @jest-environment jsdom
 */
var mock = require("./siebel-mock");
global.$ = global.jQuery = require("jquery");

var H, env;

/** Fresh globals + fresh module load for every test */
function load(cfg) {
  env = mock.install(cfg);
  jest.isolateModules(function () { require("../helpers.js"); });
  H = env.getFactory()();
  return H;
}

function sampleRecords() {
  return [
    { Id: "1", Status: "Open", "Last Name": "Smith" },
    { Id: "2", Status: "Closed", "Last Name": "Jones" },
    { Id: "3", Status: "Open", "Last Name": "Lee" }
  ];
}

beforeEach(function () {
  document.body.innerHTML = "";
  window.localStorage.clear();
});

describe("access", function () {
  test("pm() returns the named or active applet PM, null when missing", function () {
    var named = mock.createPM({}), active = mock.createPM({});
    load({ applets: { "Contact Form Applet": named }, activeApplet: active });
    expect(H.pm("Contact Form Applet")).toBe(named);
    expect(H.pm()).toBe(active);
    expect(H.pm("Nope")).toBeNull();
  });

  test("control() returns control by name", function () {
    load();
    var c = mock.createControl("Status");
    var pm = mock.createPM({ GetControls: { Status: c } });
    expect(H.control(pm, "Status")).toBe(c);
  });
});

describe("records and fields", function () {
  beforeEach(function () { load(); });

  test("record/records/field", function () {
    var pm = mock.createPM({ GetRecordSet: sampleRecords(), GetSelection: 1 });
    expect(H.record(pm)["Last Name"]).toBe("Jones");
    expect(H.records(pm)).toHaveLength(3);
    expect(H.field(pm, "Status")).toBe("Closed");
    expect(H.field(pm, "Missing")).toBe("");
    expect(H.field(pm, "Missing", "n/a")).toBe("n/a");
  });

  test("record() is {} when no records", function () {
    expect(H.record(mock.createPM({}))).toEqual({});
  });

  test("setValue calls SetActiveControlValue with the control", function () {
    var c = mock.createControl("Status");
    var pm = mock.createPM({ GetControls: { Status: c } });
    H.setValue(pm, "Status", "Open");
    expect(pm.lastCall("SetActiveControlValue").args).toEqual([c, "Open"]);
  });
});

describe("list helpers", function () {
  var pm;
  beforeEach(function () {
    load();
    pm = mock.createPM({ GetRecordSet: sampleRecords(), GetSelection: 0 });
  });

  test("findRow", function () {
    expect(H.findRow(pm, "Last Name", "Lee")).toBe(2);
    expect(H.findRow(pm, "Id", 2)).toBe(1);          // string compare
    expect(H.findRow(pm, "Last Name", "Nobody")).toBe(-1);
  });

  test("selectRow validates index", function () {
    expect(H.selectRow(pm, 2)).toBe(true);
    expect(pm.lastCall("HandleRowSelect").args).toEqual([2, false, false]);
    expect(H.selectRow(pm, 9)).toBe(false);
    expect(H.selectRow(pm, -1)).toBe(false);
  });

  test("selectWhere", function () {
    expect(H.selectWhere(pm, "Last Name", "Jones")).toBe(true);
    expect(pm.lastCall("HandleRowSelect").args[0]).toBe(1);
    expect(H.selectWhere(pm, "Last Name", "Nobody")).toBe(false);
  });

  test("drilldown defaults to selected row", function () {
    H.drilldown(pm, "Last Name");
    expect(pm.lastCall("OnDrillDown").args).toEqual(["Last Name", 0]);
    H.drilldown(pm, "Last Name", 2);
    expect(pm.lastCall("OnDrillDown").args).toEqual(["Last Name", 2]);
  });

  test("selectedIndex", function () { expect(H.selectedIndex(pm)).toBe(0); });
});

describe("methods", function () {
  test("canInvoke / invoke respect CanInvokeMethod", function () {
    load();
    var allowed = mock.createPM({}, { CanInvokeMethod: function (m) { return m === "NewRecord"; } });
    expect(H.canInvoke(allowed, "NewRecord")).toBe(true);
    expect(H.canInvoke(allowed, "DeleteRecord")).toBe(false);
    H.invoke(allowed, "NewRecord");
    expect(allowed.lastCall("InvokeMethod").args[0]).toBe("NewRecord");
    expect(H.invoke(allowed, "DeleteRecord")).toBe(false);
    expect(allowed.lastCall("InvokeMethod").args[0]).toBe("NewRecord"); // not invoked again
  });

  test("invoke converts object input to a PropertySet", function () {
    load();
    var pm = mock.createPM({});
    H.invoke(pm, "GotoView", { ViewName: "X" });
    expect(pm.lastCall("InvokeMethod").args[1].GetProperty("ViewName")).toBe("X");
  });
});

describe("PropertySets", function () {
  test("toPS / fromPS round trip with nested children", function () {
    load();
    var ps = H.toPS({ Name: "Demo", Item: { Key: "A", Value: "1" } });
    expect(H.fromPS(ps)).toEqual({ Name: "Demo", _children: [{ Key: "A", Value: "1" }] });
  });

  test("fromPS(null) is {}", function () { load(); expect(H.fromPS(null)).toEqual({}); });
});

describe("business services", function () {
  function svc(behavior) {
    return { InvokeMethod: function (method, ps, cfg) { behavior(cfg, ps, method); } };
  }

  test("resolves with output and toggles busy", async function () {
    load({ services: { Svc: svc(function (cfg) { var out = new mock.PropertySet(); out.SetProperty("Result", "OK"); cfg.cb(true, out); }) } });
    var res = await H.callBS("Svc", "Run", { A: "1" });
    expect(res).toEqual({ Result: "OK" });
    expect(env.ui.busyCalls).toBe(1);
    expect(env.ui.freeCalls).toBe(1);
  });

  test("rejects on error callback and still frees busy", async function () {
    load({ services: { Svc: svc(function (cfg) { cfg.errcb(); }) } });
    await expect(H.callBS("Svc", "Run", {})).rejects.toThrow("Svc.Run failed");
    expect(env.ui.freeCalls).toBe(1);
  });

  test("rejects when service is missing, without touching busy", async function () {
    load();
    await expect(H.callBS("Nope", "Run", {})).rejects.toThrow("Service not found: Nope");
    expect(env.ui.busyCalls).toBe(0);
  });

  test("busy:false skips the indicator", async function () {
    load({ services: { Svc: svc(function (cfg) { cfg.cb(true, new mock.PropertySet()); }) } });
    await H.callBS("Svc", "Run", {}, { busy: false });
    expect(env.ui.busyCalls).toBe(0);
  });

  test("passes input through as a PropertySet", async function () {
    var seen;
    load({ services: { Svc: svc(function (cfg, ps) { seen = ps; cfg.cb(true, new mock.PropertySet()); }) } });
    await H.callBS("Svc", "Run", { RowId: "42" });
    expect(seen.GetProperty("RowId")).toBe("42");
  });
});

describe("query and LOV", function () {
  test("query runs NewQuery, sets values, ExecuteQuery in order", function () {
    load();
    var pm = mock.createPM({ GetControls: { Status: mock.createControl("Status"), Type: mock.createControl("Type") } });
    H.query(pm, { Status: "Open", Type: "Call" });
    expect(pm.calls.map(function (c) { return c.name === "InvokeMethod" ? c.args[0] : c.name; }))
      .toEqual(["NewQuery", "SetActiveControlValue", "SetActiveControlValue", "ExecuteQuery"]);
  });

  test("lov returns result, or [] on failure", function () {
    load();
    var ctl = mock.createControl("Status");
    var ok = mock.createPM({ GetControls: { Status: ctl } }, { GetStaticLOV: function () { return ["Open", "Closed"]; } });
    expect(H.lov(ok, "Status")).toEqual(["Open", "Closed"]);
    expect(H.lov(mock.createPM({ GetControls: {} }), "Status")).toEqual([]);
  });
});

describe("events and guards", function () {
  var pm;
  beforeEach(function () { load(); pm = mock.createPM({}); });

  test("onChange attaches a binding scoped to pm", function () {
    var fn = function () {};
    H.onChange(pm, "FieldChange", fn);
    expect(pm.bindings.FieldChange.fn).toBe(fn);
    expect(pm.bindings.FieldChange.cfg.scope).toBe(pm);
  });

  test("after registers a non-sequenced method", function () {
    H.after(pm, "InvokeMethod", function () {});
    expect(pm.methods.InvokeMethod[0].cfg.sequence).toBe(false);
  });

  test("before cancels via returnStructure when fn returns false", function () {
    H.before(pm, "InvokeMethod", function (method) { return method !== "WriteRecord"; });
    var reg = pm.methods.InvokeMethod[0];
    expect(reg.cfg.sequence).toBe(true);

    var blocked = {};
    reg.fn("WriteRecord", null, null, blocked);
    expect(blocked).toEqual({ CancelOperation: true, ReturnValue: false });

    var allowed = {};
    reg.fn("NewRecord", null, null, allowed);
    expect(allowed).toEqual({});
  });

  test("guard blocks a method while predicate is false", function () {
    var open = false;
    H.guard(pm, "DeleteRecord", function () { return open; });
    var fn = pm.methods.CanInvokeMethod[0].fn;

    var rs = {};
    fn("DeleteRecord", rs);
    expect(rs).toEqual({ CancelOperation: true, ReturnValue: false });

    var other = {};
    fn("NewRecord", other);
    expect(other).toEqual({});

    open = true;
    var rs2 = {};
    fn("DeleteRecord", rs2);
    expect(rs2).toEqual({});
  });
});

describe("DOM helpers", function () {
  var pm;
  beforeEach(function () {
    load();
    document.body.innerHTML =
      "<div id='s_7_div'><input name='s_status' /><textarea name='s_notes'></textarea></div>";
    pm = mock.createPM({
      GetFullId: "7",
      GetRecordSet: sampleRecords(),
      GetSelection: 0,
      GetControls: { Status: mock.createControl("Status", "s_status"), Notes: mock.createControl("Notes", "s_notes") }
    });
  });

  test("$applet and $control find elements", function () {
    expect(H.$applet(pm).attr("id")).toBe("s_7_div");
    expect(H.$control(pm, "Status").attr("name")).toBe("s_status");
    expect(H.$control(pm, "Unknown")).toHaveLength(0);
  });

  test("readonly toggles prop and class", function () {
    var $s = H.$control(pm, "Status");
    H.readonly($s, true);
    expect($s.prop("readonly")).toBe(true);
    expect($s.hasClass("readonly")).toBe(true);
    H.readonly($s, false);
    expect($s.prop("readonly")).toBe(false);
  });

  test("show toggles visibility", function () {
    var $n = H.$control(pm, "Notes");
    H.show($n, false);
    expect($n.css("display")).toBe("none");
    H.show($n, true);
    expect($n.css("display")).not.toBe("none");
  });

  test("lockFields applies on selection change", function () {
    var apply = H.lockFields(pm, ["Status"], function (rec) { return rec.Status === "Closed"; });
    apply();
    expect(H.$control(pm, "Status").prop("readonly")).toBe(false);   // record 0 is Open
  });

  test("lockFields re-evaluates through the ShowSelection binding", function () {
    var sel = 0;
    var recs = sampleRecords();
    var pm2 = mock.createPM({ GetFullId: "7", GetControls: pm.Get("GetControls") });
    pm2.Get = function (k) {
      if (k === "GetSelection") return sel;
      if (k === "GetRecordSet") return recs;
      return mock.createPM({ GetControls: pm.Get("GetControls"), GetFullId: "7" }).Get(k);
    };
    H.lockFields(pm2, ["Status"], function (rec) { return rec.Status === "Closed"; });
    sel = 1;
    pm2.bindings.ShowSelection.fn();
    expect(H.$control(pm2, "Status").prop("readonly")).toBe(true);
    sel = 0;
    pm2.bindings.ShowSelection.fn();
    expect(H.$control(pm2, "Status").prop("readonly")).toBe(false);
  });
});

describe("toast and popups", function () {
  beforeEach(function () { load(); });

  test("toast appends a message with the right colour", function () {
    var $t = H.toast("Saved", "success");
    expect(document.body.contains($t[0])).toBe(true);
    expect($t.text()).toBe("Saved");
    expect($t[0].style.background).toMatch(/47|2f855a/i);
  });

  test("toast removes itself after the timeout", function () {
    jest.useFakeTimers();
    var $t = H.toast("Bye", "info", 100);
    jest.advanceTimersByTime(100);
    $t.stop(true, true);            // finish the fadeOut immediately
    jest.runAllTimers();
    expect(document.body.contains($t[0])).toBe(false);
    jest.useRealTimers();
  });

  test("popup sends the pick/MVG control event", function () {
    var pm = mock.createPM({ GetControls: { Account: mock.createControl("Account") } });
    H.popup(pm, "Account");
    expect(pm.lastCall("OnControlEvent").args[0]).toBe("PHYEVENT_INVOKE_PICK");
    H.popup(pm, "Account", "mvg");
    expect(pm.lastCall("OnControlEvent").args[0]).toBe("PHYEVENT_INVOKE_MVG");
  });

  test("closePopup calls ClosePopup on the popup PM", function () {
    H.closePopup();
    expect(env.popupPM.lastCall("ClosePopup")).toBeDefined();
  });
});

describe("safety, debug and misc", function () {
  test("attempt returns fallback and logs the error", function () {
    load();
    expect(H.attempt(function () { throw new Error("boom"); }, "fb")).toBe("fb");
    expect(H.attempt(function () { return 5; }, "fb")).toBe(5);
    expect(env.logs.join(" ")).toMatch(/boom/);
  });

  test("log is silent by default and active after setDebug(true)", function () {
    load();
    H.log("hidden");
    expect(env.logs).toHaveLength(0);
    H.setDebug(true);
    H.log("shown", { a: 1 });
    expect(env.logs[0]).toBe('[Helpers] shown {"a":1}');
    H.setDebug(false);
    H.log("hidden again");
    expect(env.logs).toHaveLength(1);
  });

  test("debug can be enabled through the HelpersDebug profile attribute", function () {
    load({ profile: { HelpersDebug: "Y" } });
    H.log("on");
    expect(env.logs).toHaveLength(1);
  });

  test("debug persists through localStorage", function () {
    load();
    H.setDebug(true);
    load();                                  // reload module
    H.log("persisted");
    expect(env.logs).toHaveLength(1);
  });

  test("profile reads the attribute", function () {
    load({ profile: { "Login Name": "SADMIN" } });
    expect(H.profile("Login Name")).toBe("SADMIN");
  });

  test("debounce runs only the last call", function () {
    load();
    jest.useFakeTimers();
    var fn = jest.fn();
    var d = H.debounce(fn, 200);
    d("a"); d("b"); d("c");
    jest.advanceTimersByTime(200);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith("c");
    jest.useRealTimers();
  });

  test("exposes version", function () { load(); expect(H.version).toBe("1.1.0"); });
});
