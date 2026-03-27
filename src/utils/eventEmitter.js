(function (global, factory) {
    if (typeof module !== 'undefined' && module.exports) {
        // CommonJS/Node.js
        module.exports = factory();
    } else if (typeof define === 'function' && define.amd) {
        // AMD
        define(factory);
    } else {
        // Browser global (including web workers)
        global.EventEmitter = factory();
    }
}(typeof self !== 'undefined' ? self : this, function() { 'use strict';
    return function() {
        let all = Object.create(null);

        return {
            on: function(type, handler) {
                (all[type] || (all[type] = [])).push(handler);
            },

            off: function(type, handler) {
                if (all[type]) {
                    all[type].splice(all[type].indexOf(handler) >>> 0, 1);
                }
            },

            emit: function(type, ...args) {
                (all[type] || []).slice().map(handler => {
                    handler(...args);
                });

                (all["*"] || []).slice().map(handler => {
                    handler(type, ...args);
                });
            }
        };
    };
}));
