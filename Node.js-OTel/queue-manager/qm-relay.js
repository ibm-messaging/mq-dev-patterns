/**
 * Copyright 2026 IBM Corp.
 *
 * Licensed under the Apache License, Version 2.0 (the 'License');
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 * http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 **/

// Set up debug logging options
const debug_info = require('debug')('mqsample:otel:qmr:info');
const debug_warn = require('debug')('mqsample:otel:qmr:warn');

const opentelemetry = require('@opentelemetry/api');

const {MQConnection} = require('./connection.js');
const {envSettings} = require('../settings/environment.js');
const {constants} = require('../settings/constants.js');

const {otelObjects} = require('../otels/get-otel.js');

const tracer = otelObjects.getTracer(constants.DEFAULT_APP_NAME, constants.DEFAULT_APP_VERSION);

const OTEL_ATTR_QMGR = "SampleApp-MQI-QMGR";
const OTEL_ATTR_FROM_QUEUE = "SampleApp-MQI-FROM-QUEUE";
const OTEL_ATTR_TO_QUEUE = "SampleApp-MQI-TO-QUEUE";
const OTEL_ATTR_WAIT = "SampleApp-MQI-Wait-Seconds";

class RelayInterface {
    constructor() {
    }

    // Unlike put and get in the sample, this returns the promise, so that
    // the application can wait for the relay to finish.
    relay(data) {
        debug_info(`Relay requested from Queue ${data.fromQueue} to Queue ${data.toQueue} on Queue manager ${data.qmgr}, waiting ${data.wait} seconds`);

        let qmgrData = envSettings.dataForQmgr(data.qmgr);

        if (null === qmgrData) {
            return Promise.reject(`Entry for ${data.qmgr} not found`);
        }

        return this.#performRelay(data, qmgrData);
    }

    #performRelay(data, qmgrData) {
        let conn = null;
        let teardownAttempted = false;

        return tracer.startActiveSpan(
            constants.RELAY_SPAN,
            { attributes: {
                [OTEL_ATTR_QMGR]: data.qmgr,
                [OTEL_ATTR_FROM_QUEUE]: data.fromQueue,
                [OTEL_ATTR_TO_QUEUE]: data.toQueue,
                [OTEL_ATTR_WAIT]: data.wait
                }
            },
            (span) => {
                // Asynchronous functional logic starts here
                conn = new MQConnection({...qmgrData, applName: constants.RELAY_APP_NAME});

                return conn.connect()
                .then(() => {
                    debug_info("Connection established");
                    return conn.open(constants.GET, data.fromQueue);
                })
                .then(() => {
                    return conn.openOutput(data.toQueue);
                })
                .then(() => {
                    debug_info("Queues opened");
                    return conn.getMessage();
                })
                .then((message) => {
                    if (null === message) {
                        debug_info(`No message on Queue ${data.fromQueue}`);
                        return Promise.resolve();
                    }
                    debug_info(`Got a message from Queue ${data.fromQueue}, waiting ${data.wait} seconds`);
                    return this.#wait(data.wait)
                        .then(() => {
                            return conn.putMessage(message, constants.RELAY_PROPERTY_KEY, constants.RELAY_APP_NAME);
                        })
                        .then(() => {
                            debug_info(`Put the message on Queue ${data.toQueue}`);
                            return conn.commit();
                        });
                })
                .then(() => {
                    teardownAttempted = true;
                    // Close the span for successful processing
                    span.end();

                    debug_info('Relay completed, tearing down connection');
                    return conn.teardown();
                })
                .catch((err) => {
                    debug_warn("Failure in processing relay");
                    if (err instanceof Error) {
                        span.recordException(err);
                        // Log span details, so can search in instrumentation traces.
                        debug_warn(err.message, {
                            spanId: span?.spanContext().spanId,
                            traceId: span?.spanContext().traceId,
                            traceFlag: span?.spanContext().traceFlags,
                        });
                    }
                    conn.reportError(err);

                    if (!teardownAttempted) {
                        span.setStatus({ code: opentelemetry.SpanStatusCode.ERROR });
                        // Close the span for unsuccessful processing
                        span.end();

                        // The span has already been closed, so no need to
                        // add if rollback or teardown also fails.
                        return conn.rollback()
                            .catch(() => {debug_warn("Error in rollback")})
                            .then(() => conn.teardown())
                            .catch(() => {debug_warn("Error in teardown")})
                            .then(() => Promise.reject(err));
                    }
                    return Promise.reject(err);
                });
                // Asynchronous functional logic ends here
            });
    }

    #wait(seconds) {
        return new Promise((resolve) => {
            setTimeout(resolve, seconds * 1000);
        });
    }
}

module.exports = { RelayInterface };
