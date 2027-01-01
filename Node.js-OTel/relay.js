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
const debug_info = require('debug')('mqsample:otel:relay:info');
const debug_warn = require('debug')('mqsample:otel:relay:warn');

debug_info('Relay is starting');

const {RelayInterface} = require('./queue-manager/qm-relay.js');
const {RelayActionData} = require('./data/relay-action.js');
const {constants} = require('./settings/constants.js');
const {envSettings} = require('./settings/environment.js');

const USAGE = "Usage: relay.js <QMGR> <FROM_QUEUE> <TO_QUEUE> <WAIT_SECONDS>";
const UNKNOWN_QMGR = "Queue Manager not known";

let qmi = new RelayInterface();

function parseArguments(args) {
    let data = new RelayActionData();
    let err = null;

    let wait = parseInt(args[3]);

    if (args.length < 4 || isNaN(wait) || wait < 0) {
        err = USAGE;
    } else if (!envSettings.qmgrIsKnown(args[0])) {
        err = UNKNOWN_QMGR;
    } else {
        data.qmgr = args[0];
        data.fromQueue = args[1];
        data.toQueue = args[2];
        data.wait = wait;
    }

    return {data, err};
}

// The spans are exported in batches, so give the exporter time to send
// them before the application ends.
function endApplication(code) {
    setTimeout(() => {
        debug_info("Application Completed");
        process.exit(code);
    }, constants.RELAY_FLUSH_DELAY);
}

let {data, err} = parseArguments(process.argv.slice(2));

if (null !== err) {
    debug_warn(err);
    console.error(err);
    process.exit(1);
}

qmi.relay(data)
    .then(() => {
        endApplication(0);
    })
    .catch((err) => {
        debug_warn(err);
        endApplication(1);
    });
