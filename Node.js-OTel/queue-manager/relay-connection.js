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

const mq = require('ibmmq');

// Decoder needed to process GET messages
const StringDecoder = require('string_decoder').StringDecoder;
const decoder = new StringDecoder('utf8');

// Set up debug logging options
const debug_info = require('debug')('mqsample:otel:relayconnection:info');
const debug_warn = require('debug')('mqsample:otel:relayconnection:warn');

const { constants } = require('../settings/constants');

const MQC = mq.MQC;

// Gets a message from one queue, and puts it on another queue with an
// additional message property.
class RelayConnection {
  #qmgrData = null;

  #mqcno = null;
  #hConn = null;
  #hInQueue = null;
  #hOutQueue = null;

  constructor(qmgrData) {
    debug_info(`Creating relay connection for ${qmgrData[constants.QMGR]}`);

    this.#qmgrData = qmgrData;
    this.#buildMQCNO();
  }

  connect() {
    let me = this;
    return new Promise(function resolver(resolve, reject) {
      debug_info('Attempting Connection to Queue Manager');
      mq.Connx(me.#qmgrData[constants.QMGR], me.#mqcno, function (err, hConn) {
        debug_info('Inside Connection Callback function');
        if (err) {
          reject(err);
        } else {
          debug_info("MQCONN to %s successful ", me.#qmgrData[constants.QMGR]);
          me.#hConn = hConn;
          resolve();
        }
      });
    });
  }

  openQueues(fromQueue, toQueue) {
    let me = this;
    return me.#openQueue(fromQueue, MQC.MQOO_INPUT_AS_Q_DEF)
      .then((hObj) => {
        me.#hInQueue = hObj;
        return me.#openQueue(toQueue, MQC.MQOO_OUTPUT);
      })
      .then((hObj) => {
        me.#hOutQueue = hObj;
      });
  }

  // Resolves with the message body and its persistence, or null if the
  // queue is empty.
  get() {
    debug_info('Attempting to get the message to relay');
    let me = this;
    let msgHandle = null;
    return me.#createMessageHandle()
      .then((mh) => {
        msgHandle = mh;
        return me.#getSingleMessage(msgHandle);
      })
      .finally(() => {
        return msgHandle ? me.#deleteMessageHandle(msgHandle) : Promise.resolve();
      });
  }

  // The property is set on a new message handle, so the MQ client adds
  // a new traceparent for the active span.
  put(message) {
    debug_info('Putting the message to relay');
    let me = this;
    let msgHandle = null;
    return me.#createMessageHandle()
      .then((mh) => {
        msgHandle = mh;
        return me.#setRelayProperty(msgHandle);
      })
      .then(() => {
        return me.#putMessage(msgHandle, message);
      })
      .finally(() => {
        return msgHandle ? me.#deleteMessageHandle(msgHandle) : Promise.resolve();
      });
  }

  // Commits the get and the put together.
  commit() {
    debug_info('Committing the unit of work');
    let me = this;
    return new Promise((resolve, reject) => {
      mq.Cmit(me.#hConn, function (err) {
        if (err) {
          debug_warn('Error committing', err);
          reject(err);
        } else {
          resolve();
        }
      });
    });
  }

  // Puts the message back on the queue it was got from. A disconnect
  // would commit the get, so this has to come first.
  rollback() {
    debug_info('Rolling back the unit of work');
    let me = this;
    return new Promise((resolve, reject) => {
      if (!me.#hConn) {
        resolve();
      } else {
        mq.Back(me.#hConn, function (err) {
          if (err) {
            debug_warn('Error rolling back', err);
            reject(err);
          } else {
            resolve();
          }
        });
      }
    });
  }

  teardown() {
    debug_info('Tearing down the connection');
    let me = this;
    return new Promise(function resolver(resolve, reject) {
      me.#closeQueue(me.#hInQueue)
        .then(() => {
          me.#hInQueue = null;
          return me.#closeQueue(me.#hOutQueue);
        })
        .then(() => {
          me.#hOutQueue = null;
          return me.#disconnectFromMQ();
        })
        .then(() => {
          me.#hConn = null;
          resolve();
        })
        .catch((err) => {
          debug_warn(err);
          reject(err);
        });
    });
  }

  reportError(err) {
    let errMsg = err.message || err;
    debug_warn("MQ call failed with error : " + errMsg);
  }

  #buildMQCNO() {
    debug_info(`Creating CNO for ${this.#qmgrData[constants.QMGR]} relay`);

    let mqcno = new mq.MQCNO();
    mqcno.Options = MQC.MQCNO_CLIENT_BINDING;

    // Set Application name
    mqcno.ApplName = constants.RELAY_APP_NAME;

    if (this.#qmgrData[constants.APP_USER]) {
      let csp = new mq.MQCSP();
      csp.UserId = this.#qmgrData[constants.APP_USER];
      csp.Password = this.#qmgrData[constants.APP_PASSWORD];
      mqcno.SecurityParms = csp;
    }

    // Make the MQCNO refer to the MQCD
    mqcno.ClientConn = this.#buildClientConnection();
    this.#mqcno = mqcno;

    debug_info("MQ connection object created");
  }

  #buildClientConnection() {
    // No CCDT being used here
    // Fill in relevant fields for the MQCD
    let cd = new mq.MQCD();
    cd.ChannelName = this.#qmgrData[constants.CHANNEL];
    cd.ConnectionName = `${this.#qmgrData[constants.QM_HOST]}(${this.#qmgrData[constants.QM_PORT]})`;

    debug_info('Connections string is ', cd.ConnectionName);

    return cd;
  }

  #openQueue(queue, openOptions) {
    let me = this;
    return new Promise(function resolver(resolve, reject) {
      debug_info(`Opening queue ${queue}`);
      let od = new mq.MQOD();

      od.ObjectName = queue;
      od.ObjectType = MQC.MQOT_Q;

      mq.Open(me.#hConn, od, openOptions, function (err, hObj) {
        debug_info('Inside MQ Open Callback function');
        if (err) {
          reject(err);
        } else {
          debug_info("MQOPEN of %s successful", od.ObjectName);
          resolve(hObj);
        }
      });
    });
  }

  #getSingleMessage(mh) {
    let me = this;
    return new Promise((resolve, reject) => {
      let buf = Buffer.alloc(1024);

      let mqmd = new mq.MQMD();
      let gmo = new mq.MQGMO();

      // Adding in Otel instrumentation adds in
      // extra RFH2 headers.
      gmo.OtelOpts.RemoveRFH2 = true;

      // Say that we want the properties to be returned via a
      // handle (as opposed to being in the message body with an RFH2
      // structure, or being ignored).
      // Under syncpoint, so the message goes back on the queue if the
      // relay fails before the put.
      gmo.Options = MQC.MQGMO_SYNCPOINT |
        MQC.MQGMO_NO_WAIT |
        MQC.MQGMO_CONVERT |
        MQC.MQGMO_PROPERTIES_IN_HANDLE |
        MQC.MQGMO_FAIL_IF_QUIESCING;

      // And set the handle that we want to use.
      gmo.MsgHandle = mh;

      mq.GetSync(me.#hInQueue, mqmd, gmo, buf, (err, len) => {
        if (err) {
          if (err.mqrc == MQC.MQRC_NO_MSG_AVAILABLE) {
            debug_info("no message available");
            resolve(null);
          } else {
            debug_warn('Error retrieving message', err);
            reject(err);
          }
        } else {
          resolve({
            body: decoder.write(buf.slice(0, len)),
            persistence: mqmd.Persistence
          });
        }
      });
    });
  }

  #putMessage(mh, message) {
    let mqmd = new mq.MQMD();
    let pmo = new mq.MQPMO();

    // Keep the persistence of the message that was got, otherwise the
    // queue default is used and a persistent message could be lost.
    mqmd.Persistence = message.persistence;

    // Describe how the Put should behave
    pmo.Options = MQC.MQPMO_SYNCPOINT |
      MQC.MQPMO_NEW_MSG_ID |
      MQC.MQPMO_NEW_CORREL_ID;

    // The properties for the message are in the handle.
    pmo.OriginalMsgHandle = mh;

    return mq.PutPromise(this.#hOutQueue, mqmd, pmo, message.body);
  }

  #createMessageHandle() {
    let me = this;
    return new Promise((resolve, reject) => {
      const cmho = new mq.MQCMHO();

      mq.CrtMh(me.#hConn, cmho, function (err, mh) {
        if (err) {
          debug_warn('Error creating message handle', err);
          reject(err);
        } else {
          resolve(mh);
        }
      });
    });
  }

  #deleteMessageHandle(mh) {
    let me = this;
    return new Promise((resolve) => {
      let dmho = new mq.MQDMHO();
      mq.DltMh(me.#hConn, mh, dmho, function (err) {
        if (err) {
          debug_warn('Error deleting message handle', err);
        }
        // Potential memory leak, but functionally carry on.
        resolve();
      });
    });
  }

  #setRelayProperty(mh) {
    let me = this;
    return new Promise((resolve, reject) => {
      mq.SetMp(me.#hConn, mh, new mq.MQSMPO(), constants.RELAY_PROPERTY_KEY,
        new mq.MQPD(), constants.RELAY_APP_NAME, function (err) {
          if (err) {
            debug_warn('Error setting message property', err);
            reject(err);
          } else {
            resolve();
          }
        });
    });
  }

  #closeQueue(hObj) {
    return new Promise(function resolver(resolve, reject) {
      if (!hObj) {
        debug_info('No queue handle to close');
        resolve();
      } else {
        mq.Close(hObj, 0, function (err) {
          if (err) {
            reject(err);
          } else {
            debug_info("MQCLOSE successful");
            resolve();
          }
        });
      }
    });
  }

  #disconnectFromMQ() {
    debug_info('Disconnecting');
    let me = this;
    return new Promise(function resolver(resolve, reject) {
      if (!me.#hConn) {
        debug_warn('disconnect attempt, when connection not known');
        resolve();
      } else {
        mq.Disc(me.#hConn, function (err) {
          if (err) {
            debug_warn('Error Detected in Disconnect operation', err);
            reject(err);
          } else {
            debug_info("MQDISC successful");
            resolve();
          }
        });
      }
    });
  }

}

module.exports = { RelayConnection };
