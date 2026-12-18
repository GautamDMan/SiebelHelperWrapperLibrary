
define("custom/utils/SiebelAsyncUtils", ["jquery"], function ($) {
    "use strict";

    var Utils = {};

    /* ---------------------------------------------------------
     * 1. BASIC UTILITIES
     * --------------------------------------------------------- */

    Utils.isFunction = function (value) {
        return typeof value === "function";
    };

    Utils.isDefined = function (value) {
        return typeof value !== "undefined" && value !== null;
    };

    Utils.noop = function () {};

    Utils.safeCall = function (fn, context, args, fallback) {
        try {
            if (Utils.isFunction(fn)) {
                return fn.apply(context || null, args || []);
            }
        } catch (error) {
            Utils.logError("safeCall", error);
        }

        return fallback;
    };

    Utils.logError = function (source, error) {
        if (window.console && Utils.isFunction(window.console.error)) {
            window.console.error(
                "[Siebel Open UI][" + source + "]",
                error
            );
        }
    };

    /* ---------------------------------------------------------
     * 2. DELAY / SETTIMEOUT
     * --------------------------------------------------------- */

    // Promise-based replacement for setTimeout.

    Utils.delay = function (milliseconds) {
        var deferred = $.Deferred();

        window.setTimeout(function () {
            deferred.resolve();
        }, Math.max(0, milliseconds || 0));

        return deferred.promise();
    };

    // Execute a function after a delay.

    Utils.executeAfter = function (callback, milliseconds) {
        return window.setTimeout(function () {
            Utils.safeCall(callback);
        }, milliseconds || 0);
    };

    // Execute callback repeatedly with a delay between calls.

    Utils.executeSequence = function (callbacks, delayMs) {
        var deferred = $.Deferred();
        var index = 0;

        function executeNext() {
            if (index >= callbacks.length) {
                deferred.resolve();
                return;
            }

            var callback = callbacks[index++];

            try {
                var result = Utils.isFunction(callback)
                    ? callback()
                    : null;

                $.when(result).then(
                    function () {
                        Utils.delay(delayMs || 0).then(executeNext);
                    },
                    function (error) {
                        deferred.reject(error);
                    }
                );
            } catch (error) {
                deferred.reject(error);
            }
        }

        executeNext();

        return deferred.promise();
    };

    /* ---------------------------------------------------------
     * 3. PROMISE UTILITIES
     * --------------------------------------------------------- */

    // Normalize a value, callback result or promise into
    // a jQuery promise.

    Utils.toPromise = function (value) {
        return $.when(value);
    };

    // Execute a function and convert its result into a promise.

    Utils.executeAsync = function (callback, context, args) {
        var deferred = $.Deferred();

        try {
            if (!Utils.isFunction(callback)) {
                deferred.reject(
                    new Error("Callback must be a function")
                );
                return deferred.promise();
            }

            $.when(callback.apply(context || null, args || []))
                .then(
                    function () {
                        deferred.resolve.apply(deferred, arguments);
                    },
                    function () {
                        deferred.reject.apply(deferred, arguments);
                    }
                );

        } catch (error) {
            deferred.reject(error);
        }

        return deferred.promise();
    };

    // Execute multiple asynchronous operations.

    Utils.whenAll = function (tasks) {
        tasks = tasks || [];

        if (!tasks.length) {
            return $.Deferred().resolve().promise();
        }

        return $.when.apply($, tasks);
    };

    // Add a timeout to an existing asynchronous operation.
    // task can be a function or an existing promise.

    Utils.withTimeout = function (task, milliseconds, message) {
        var deferred = $.Deferred();
        var timer;
        var completed = false;
        var result;

        function finish(method, args) {
            if (completed) {
                return;
            }

            completed = true;
            window.clearTimeout(timer);

            deferred[method].apply(deferred, args);
        }

        timer = window.setTimeout(function () {
            finish("reject", [
                new Error(message || "Operation timed out")
            ]);
        }, milliseconds);

        try {
            result = Utils.isFunction(task) ? task() : task;

            $.when(result).then(
                function () {
                    finish("resolve", arguments);
                },
                function () {
                    finish("reject", arguments);
                }
            );

        } catch (error) {
            finish("reject", [error]);
        }

        return deferred.promise();
    };

    /* ---------------------------------------------------------
     * 4. RETRY FAILED OPERATIONS
     * --------------------------------------------------------- */

    // maxAttempts includes the initial execution.

    Utils.retry = function (task, maxAttempts, delayMs) {
        var deferred = $.Deferred();
        var attempts = 0;

        maxAttempts = Math.max(1, maxAttempts || 3);

        function execute() {
            attempts++;

            Utils.executeAsync(task).then(
                function () {
                    deferred.resolve.apply(deferred, arguments);
                },
                function (error) {
                    if (attempts >= maxAttempts) {
                        deferred.reject(error);
                        return;
                    }

                    Utils.delay(delayMs || 0).then(execute);
                }
            );
        }

        execute();

        return deferred.promise();
    };

    /* ---------------------------------------------------------
     * 5. WAIT FOR DOM / CONDITION
     * --------------------------------------------------------- */

    // Poll a condition until it returns true or times out.
    // The condition may return a boolean or a promise.

    Utils.waitFor = function (condition, options) {
        var deferred = $.Deferred();
        var interval;
        var timeout;
        var timer;
        var completed = false;
        var checking = false;

        options = options || {};

        interval = options.interval || 100;
        timeout = options.timeout || 10000;

        function finish(method, value) {
            if (completed) {
                return;
            }

            completed = true;
            window.clearTimeout(timer);
            deferred[method](value);
        }

        function check() {
            if (completed || checking) {
                return;
            }

            checking = true;

            Utils.executeAsync(condition).then(
                function (result) {
                    checking = false;

                    if (result) {
                        finish("resolve", result);
                    } else {
                        window.setTimeout(check, interval);
                    }
                },
                function (error) {
                    checking = false;
                    finish("reject", error);
                }
            );
        }

        timer = window.setTimeout(function () {
            finish(
                "reject",
                new Error("Condition was not satisfied before timeout")
            );
        }, timeout);

        check();

        return deferred.promise();
    };

    // Wait until an element exists in the DOM.

    Utils.waitForElement = function (selector, options) {
        return Utils.waitFor(function () {
            return $(selector).length
                ? $(selector)
                : false;
        }, options);
    };

    /* ---------------------------------------------------------
     * 6. SEQUENTIAL EXECUTION
     * --------------------------------------------------------- */

    // Execute asynchronous tasks one after another.
    // Each task receives the previous task's resolved value.

    Utils.runSequential = function (tasks) {
        var chain = $.Deferred().resolve().promise();

        $.each(tasks || [], function (index, task) {
            chain = chain.then(function (previousResult) {
                return Utils.executeAsync(
                    task,
                    null,
                    [previousResult]
                );
            });
        });

        return chain;
    };

    /* ---------------------------------------------------------
     * 7. DEBOUNCE / THROTTLE
     * --------------------------------------------------------- */

    Utils.debounce = function (callback, wait) {
        var timer;

        return function () {
            var context = this;
            var args = arguments;

            window.clearTimeout(timer);

            timer = window.setTimeout(function () {
                callback.apply(context, args);
            }, wait || 0);
        };
    };

    Utils.throttle = function (callback, wait) {
        var lastExecution = 0;

        return function () {
            var now = new Date().getTime();

            if (now - lastExecution >= wait) {
                lastExecution = now;
                callback.apply(this, arguments);
            }
        };
    };

    /* ---------------------------------------------------------
     * 8. EXECUTE ONCE
     * --------------------------------------------------------- */

    Utils.once = function (callback) {
        var executed = false;
        var result;

        return function () {
            if (!executed) {
                executed = true;
                result = callback.apply(this, arguments);
            }

            return result;
        };
    };

    /* ---------------------------------------------------------
     * 9. SAFE PROPERTY ACCESS
     * --------------------------------------------------------- */

    Utils.getValue = function (object, path, defaultValue) {
        var parts = path.split(".");
        var current = object;
        var i;

        for (i = 0; i < parts.length; i++) {
            if (!Utils.isDefined(current)) {
                return defaultValue;
            }

            current = current[parts[i]];
        }

        return Utils.isDefined(current)
            ? current
            : defaultValue;
    };

    return Utils;
});
