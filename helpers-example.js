/**
 * Example: showcases every function in helpers.js (v1.1.0)
 * Place in: siebel/custom/helpers-example.js
 * Applet:   any list or form applet (e.g. Contact List Applet)
 *
 * Field, control and applet names below are placeholders; replace them with your own.
 */
if (typeof SiebelAppFacade.HelpersExamplePM === "undefined") {
  SiebelJS.Namespace("SiebelAppFacade.HelpersExamplePM");

  define("siebel/custom/helpers-example", ["siebel/custom/helpers", "siebel/pmodel"], function (H) {

    SiebelAppFacade.HelpersExamplePM = (function () {

      function HelpersExamplePM(pm) {
        SiebelAppFacade.HelpersExamplePM.superclass.constructor.apply(this, arguments);
      }
      SiebelJS.Extend(HelpersExamplePM, SiebelAppFacade.PresentationModel);

      /* ================================================================
       * Init: register events and guards (runs once, before data loads)
       * ============================================================== */
      HelpersExamplePM.prototype.Init = function () {
        SiebelAppFacade.HelpersExamplePM.superclass.Init.apply(this, arguments);
        var pm = this;

        // --- Debug flag: also available via ?helpersDebug=1 or profile attr HelpersDebug=Y
        H.setDebug(true);                                        // setDebug

        // --- onChange: react to any field change
        H.onChange(pm, "FieldChange", function (control, value) {
          H.log("Field changed", { control: control.GetName(), value: value });   // log
        });

        // --- after: set defaults after NewRecord
        H.after(pm, "InvokeMethod", function (method) {
          if (method === "NewRecord") H.setValue(pm, "Status", "Open");           // setValue
        });

        // --- before: block save when a mandatory field is empty (return false cancels)
        H.before(pm, "InvokeMethod", function (method) {
          if (method === "WriteRecord" && !H.field(pm, "Last Name")) {            // field
            H.toast("Last Name is required", "error");                            // toast
            return false;
          }
        });

        // --- guard: disable DeleteRecord for closed records (greys out button/menu)
        H.guard(pm, "DeleteRecord", function () {
          return H.field(pm, "Status") !== "Closed";
        });
      };

      /* ================================================================
       * Setup: data and PM access
       * ============================================================== */
      HelpersExamplePM.prototype.Setup = function () {
        SiebelAppFacade.HelpersExamplePM.superclass.Setup.apply(this, arguments);
        var pm = this;

        // --- Access: view / applet / pm / control
        var view      = H.view();                                // view
        var applet    = H.applet();                              // applet (active)
        var otherPM   = H.pm("Contact Form Applet");             // pm (may be null)
        var statusCtl = H.control(pm, "Status");                 // control
        H.log("View", view.GetName());

        // --- Records and fields
        var rec   = H.record(pm);                                // record
        var rows  = H.records(pm);                               // records
        var email = H.field(pm, "Email", "n/a");                 // field with fallback
        H.log("Rows loaded", rows.length);

        // --- List helpers
        var idx = H.findRow(pm, "Last Name", "Smith");           // findRow (-1 if absent)
        if (idx >= 0) H.selectRow(pm, idx);                      // selectRow
        H.selectWhere(pm, "Status", "Open");                     // selectWhere
        H.log("Selected index", H.selectedIndex(pm));            // selectedIndex
        // H.drilldown(pm, "Last Name");                         // drilldown on selected row

        // --- Methods
        if (H.canInvoke(pm, "NewRecord")) H.log("NewRecord is available");   // canInvoke
        // H.invoke(pm, "GotoView", { ViewName: "Contact List View" });      // invoke

        // --- PropertySets
        var ps = H.toPS({ Name: "Demo", Items: { Key: "A", Value: "1" } });  // toPS
        H.log("Round trip", H.fromPS(ps));                                   // fromPS

        // --- Business service: busy indicator is shown and cleared automatically
        H.callBS("Workflow Process Manager", "RunProcess", {                 // callBS
          ProcessName: "My Sample Workflow",
          RowId: H.field(pm, "Id")
        })
        .then(function (res) { H.toast("Workflow finished", "success"); H.log("Result", res); })
        .catch(function (err) { H.toast(err.message, "error"); });

        // Skip the busy indicator for quick background calls
        // H.callBS("My Service", "Ping", {}, { busy: false });

        // --- Manual busy indicator
        H.busy(true);                                                        // busy
        H.busy(false);

        // --- Query (list applets)
        // H.query(pm, { Status: "Open", Type: "Call" });                    // query

        // --- LOV (verify the returned shape on your IP version)
        H.log("Status LOV", H.lov(pm, "Status"));                            // lov

        // --- attempt: never let a lookup break the applet
        var safeVal = H.attempt(function () {                                // attempt
          return H.pm("Missing Applet").Get("GetRecordSet")[0].Id;
        }, "none");
        H.log("Safe value", safeVal);

        // --- Misc
        H.log("Login", H.profile("Login Name"));                             // profile
        var onSearch = H.debounce(function (text) { H.log("Search", text); }, 400);   // debounce
        onSearch("sie");
      };

      /* ================================================================
       * ShowUI: DOM work (applet is rendered by now)
       * ============================================================== */
      HelpersExamplePM.prototype.ShowUI = function () {
        SiebelAppFacade.HelpersExamplePM.superclass.ShowUI.apply(this, arguments);
        var pm = this;

        H.$applet(pm).addClass("my-custom-applet");                          // $applet

        var $status = H.$control(pm, "Status");                              // $control
        H.readonly($status, true);                                           // readonly

        var $notes = H.$control(pm, "Comments");
        H.show($notes, H.field(pm, "Type") === "Call");                      // show

        // lockFields: re-evaluates every time the selected record changes
        var applyLock = H.lockFields(pm, ["Last Name", "Email"], function (rec) {   // lockFields
          return rec.Status === "Closed";
        });
        applyLock();                                                         // apply to the current record
      };

      /* ================================================================
       * Popups (call from a button handler or PR event)
       * ============================================================== */
      HelpersExamplePM.prototype.OpenAccountPick = function () {
        H.popup(this, "Account", "pick");                                    // popup (or "mvg")
      };
      HelpersExamplePM.prototype.CloseAnyPopup = function () {
        H.closePopup();                                                      // closePopup
      };

      return HelpersExamplePM;
    }());

    return "SiebelAppFacade.HelpersExamplePM";
  });
}
