/**
 * Example: showcases every function in helpers.js
 * Place in: siebel/custom/helpers-example.js
 * Applet:   any form or list applet (e.g. Contact Form Applet)
 *
 * Field/control names below (Status, Type, Id, Last Name, ...) are placeholders.
 * Replace with names from your own applet.
 */
if (typeof SiebelAppFacade.HelpersExamplePM === "undefined") {
  SiebelJS.Namespace("SiebelAppFacade.HelpersExamplePM");

  define("siebel/custom/helpers-example", ["siebel/custom/helpers", "siebel/pmodel"], function (H) {

    SiebelAppFacade.HelpersExamplePM = (function () {

      function HelpersExamplePM(pm) {
        SiebelAppFacade.HelpersExamplePM.superclass.constructor.apply(this, arguments);
      }
      SiebelJS.Extend(HelpersExamplePM, SiebelAppFacade.PresentationModel);

      HelpersExamplePM.prototype.Init = function () {
        SiebelAppFacade.HelpersExamplePM.superclass.Init.apply(this, arguments);
        var pm = this;

        /* ------------------------------------------------------------
         * 1. EVENTS: onChange / before / after
         * ---------------------------------------------------------- */

        // React when any field value changes
        H.onChange(pm, "FieldChange", function (control, value) {
          H.log("Field changed", { control: control.GetName(), value: value });
        });

        // Run after NewRecord: set defaults
        H.after(pm, "InvokeMethod", function (method) {
          if (method === "NewRecord") {
            H.setValue(pm, "Status", "Open");           // setValue
          }
        });

        // Run before WriteRecord: block save when a field is empty
        H.before(pm, "InvokeMethod", function (method) {
          if (method === "WriteRecord" && !H.field(pm, "Last Name")) {   // field
            H.log("Save blocked: Last Name is empty");
            return false;                                // cancel the method
          }
        });
      };

      HelpersExamplePM.prototype.Setup = function () {
        SiebelAppFacade.HelpersExamplePM.superclass.Setup.apply(this, arguments);
        var pm = this;

        /* ------------------------------------------------------------
         * 2. ACCESS: view / applet / pm / control
         * ---------------------------------------------------------- */
        var view       = H.view();                       // active view
        var activeApp  = H.applet();                     // active applet
        var otherPM    = H.pm("Contact List Applet");    // PM of a named applet (may be null)
        var statusCtl  = H.control(pm, "Status");        // control object
        H.log("View", view.GetName());
        H.log("Control", statusCtl && statusCtl.GetName());

        /* ------------------------------------------------------------
         * 3. DATA: record / records / field
         * ---------------------------------------------------------- */
        var rec   = H.record(pm);                        // { "Last Name": "...", ... }
        var all   = H.records(pm);                       // array of records (current page)
        var email = H.field(pm, "Email", "n/a");         // with fallback
        H.log("Current record", rec);
        H.log("Rows loaded", all.length);
        H.log("Email", email);

        /* ------------------------------------------------------------
         * 4. METHODS: canInvoke / invoke
         * ---------------------------------------------------------- */
        if (H.canInvoke(pm, "NewRecord")) {
          H.log("NewRecord is available");
        }
        // Invoke with a plain object, converted to PropertySet for you
        H.invoke(pm, "GotoView", { ViewName: "Contact List View" });

        /* ------------------------------------------------------------
         * 5. PROPERTYSETS: toPS / fromPS
         * ---------------------------------------------------------- */
        var ps = H.toPS({
          Name: "Demo",
          Items: { Key: "A", Value: "1" }                // nested object becomes a child PS
        });
        H.log("Round trip", H.fromPS(ps));               // { Name: "Demo", _children: [{...}] }

        /* ------------------------------------------------------------
         * 6. BUSINESS SERVICE: callBS (Promise)
         * ---------------------------------------------------------- */
        H.callBS("Workflow Process Manager", "RunProcess", {
          ProcessName: "My Sample Workflow",
          RowId: H.field(pm, "Id")
        })
        .then(function (res) { H.log("Workflow result", res); })
        .catch(function (err) { H.log("Workflow failed: " + err.message); });

        /* ------------------------------------------------------------
         * 7. QUERY: query (run on a list applet)
         * ---------------------------------------------------------- */
        // H.query(pm, { Status: "Open", Type: "Call" });

        /* ------------------------------------------------------------
         * 8. MISC: profile / debounce
         * ---------------------------------------------------------- */
        H.log("Login name", H.profile("Login Name"));

        var onSearchInput = H.debounce(function (text) {
          H.log("Search for", text);
        }, 400);
        onSearchInput("sie");                            // only the last call within 400ms runs
      };

      HelpersExamplePM.prototype.ShowUI = function () {
        SiebelAppFacade.HelpersExamplePM.superclass.ShowUI.apply(this, arguments);
        var pm = this;

        /* ------------------------------------------------------------
         * 9. DOM: $applet / $control / show / readonly
         * ---------------------------------------------------------- */
        var $applet = H.$applet(pm);
        $applet.addClass("my-custom-applet");

        var $status = H.$control(pm, "Status");
        H.readonly($status, true);                       // make the field read-only

        var $notes = H.$control(pm, "Comments");
        H.show($notes, H.field(pm, "Type") === "Call");  // show only for calls
      };

      return HelpersExamplePM;
    }());

    return "SiebelAppFacade.HelpersExamplePM";
  });
}
