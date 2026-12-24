/**
 * Copyright 2025, 2026 IBM Corp.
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
const debug_info = require('debug')('mqsample:otel:connection:info');
const debug_warn = require('debug')('mqsample:otel:connection:warn');

const { constants } = require('../settings/constants');
const { appLimits } = require('../settings/limits.js');

const DEFAULT_APP_NAME = constants.DEFAULT_APP_NAME;
const MQC = mq.MQC;

class MQConnection {
  #qmgrData = null;
  #applName = "";

  #mqcno = null;
  #hConn = null;
  #hQueue = null;
  #hOutQueue = null;

  constructor(qmgrData) {
    debug_info(`Creating connection for ${qmgrData[constants.QMGR]}`);

    this.#qmgrData = qmgrData;
    this.#applName = qmgrData.applName || DEFAULT_APP_NAME;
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

  open(type, queue) {
    debug_info(`Opening Connection to ${queue} in mode ${type}`);

    let openOptions = null;
    switch (type) {
      case constants.PUT:
        openOptions = MQC.MQOO_OUTPUT;
        break;
      case constants.GET:
        openOptions = MQC.MQOO_INPUT_AS_Q_DEF;
        break;
    }

    return this.#openQueue(queue, openOptions)
      .then((hObj) => {
        this.#hQueue = hObj;
      });
  }

  // Opens a second queue, to put the messages that are got from the queue
  // that was opened with open.
  openOutput(queue) {
    debug_info(`Opening output queue ${queue}`);
    return this.#openQueue(queue, MQC.MQOO_OUTPUT)
      .then((hObj) => {
        this.#hOutQueue = hObj;
      });
  }

  put(quantity, message) {
    var promises = [];

    for (let i = 0; i < quantity; i++) {
      let iteration = i + 1;
      let msgObject = {
        'Message': message,
        'Count': '' + iteration + ' of ' + quantity,
        'Sent': '' + new Date()
      }

      if (appLimits.shouldItFail()) {
        debug_info('**** Message being marked as promblematic');
        msgObject[constants.DAMAGED_KEY] = '**** Rogue Message ****';
      }

      let msg = JSON.stringify(msgObject);

      var mqmd = new mq.MQMD(); // Defaults are fine.
      var pmo = new mq.MQPMO();

      // Describe how the Put should behave
      pmo.Options = MQC.MQPMO_NO_SYNCPOINT |
        MQC.MQPMO_NEW_MSG_ID |
        MQC.MQPMO_NEW_CORREL_ID;

      debug_info('Putting message onto queue');
      promises.push(mq.PutPromise(this.#hQueue, mqmd, pmo, msg));
    }
    return Promise.all(promises);
  }

  get(limit) {
    let me = this;
    return new Promise((resolve, reject) => {
      let obtainedMessages = [];
      me.#getSomeMessages(obtainedMessages, limit)
        .then((allFoundMessages) => {
          debug_info("replying with messages obtained from get action");
          resolve(allFoundMessages);
        })
        .catch((err) => {
          reject(err);
        })
    });
  }

  // Gets one message, under syncpoint, so commit or rollback has to follow.
  // Resolves with the body and the persistence of the message, or with null
  // if the queue is empty.
  getMessage() {
    debug_info('Attempting to get a message under syncpoint');
    let me = this;
    let msgHeader = null;
    return me.#CreateMessageHeader()
      .then((mh) => {
        msgHeader = mh;
        return me.#getRawMessage(msgHeader);
      })
      .finally(() => {
        return msgHeader ? me.#DeleteMessageHeader(msgHeader) : Promise.resolve();
      });
  }

  // Puts a message that getMessage returned on the output queue, under
  // syncpoint, with a message property. The property is set on a new message
  // handle, so the MQ client adds a new traceparent for the active span.
  putMessage(message, propertyName, propertyValue) {
    debug_info('Putting a message under syncpoint');
    let me = this;
    let msgHeader = null;
    return me.#CreateMessageHeader()
      .then((mh) => {
        msgHeader = mh;
        return me.#setProperty(msgHeader, propertyName, propertyValue);
      })
      .then(() => {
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
        pmo.OriginalMsgHandle = msgHeader;

        return mq.PutPromise(me.#hOutQueue, mqmd, pmo, message.body);
      })
      .finally(() => {
        return msgHeader ? me.#DeleteMessageHeader(msgHeader) : Promise.resolve();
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
      me.#closeMQConnection()
        .then(() => {
          me.#hQueue = null;
          return me.#hOutQueue ? me.#closeQueue(me.#hOutQueue) : Promise.resolve();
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
    debug_info(`Creating CNO for ${this.#qmgrData[constants.QMGR]} request`);

    let mqcno = new mq.MQCNO();
    mqcno.Options = MQC.MQCNO_CLIENT_BINDING;

    // Set Application name
    mqcno.ApplName = this.#applName;

    //debug_info(this.#qmgrData);

    if (this.#qmgrData[constants.APP_USER]) {
      let csp = new mq.MQCSP();
      csp.UserId = this.#qmgrData[constants.APP_USER];
      csp.Password = this.#qmgrData[constants.APP_PASSWORD];
      mqcno.SecurityParms = csp;
    }

    let sco = this.#determineSCO(mqcno);

    // Make the MQCNO refer to the MQCD
    mqcno.ClientConn = this.#buildClientConnection(mqcno);
    this.#mqcno = mqcno;

    debug_info("MQ connection object created");
  }

  #determineSCO(mqcno) {
    let sco = null;
    if (this.#qmgrData[constants.KEY_REPOSITORY]) {
      debug_info('Key Repository has been specified');
      // *** For TLS ***
      sco = new mq.MQSCO();
      sco.KeyRepository = this.#qmgrData[constants.KEY_REPOSITORY];
      // And make the CNO refer to the SSL Connection Options
      mqcno.SSLConfig = sco;
    }
    return sco;
  }

  #getConnection() {
    return `${this.#qmgrData[constants.QM_HOST]}(${this.#qmgrData[constants.QM_PORT]})`;
  }

  #buildClientConnection(mqcno) {
    // No CCDT being used here
    // Fill in relevant fields for the MQCD
    let cd = new mq.MQCD();
    cd.ChannelName = this.#qmgrData[constants.CHANNEL];
    cd.ConnectionName = this.#getConnection();

    debug_info('Connections string is ', cd.ConnectionName);

    if (this.#qmgrData[constants.KEY_REPOSITORY]) {
      debug_info('Will be running in TLS Mode');

      // *** For TLS ***
      cd.SSLCipherSpec = this.#qmgrData[constants.CIPHER];
      cd.SSLClientAuth = MQC.MQSCA_OPTIONAL;

      // And make the CNO refer to the SSL Connection Options
      mqcno.SSLConfig = sco;
    }

    return cd;
  }

  #getSomeMessages(obtainedMessages, limit) {
    return new Promise((resolve, reject) => {
      debug_info("In recursive loop looking for messages");
      this.#getSingleMessageProcess()
        .then((messageData) => {
          if (messageData) {
            debug_info('Message is not empty')
            obtainedMessages.push(messageData);
            debug_info('Interim Number of messages obtained : ', obtainedMessages.length);
            if (obtainedMessages.length < limit) {
              this.#getSomeMessages(obtainedMessages, limit)
                .then((result) => {
                  resolve(result);
                })
                .catch((err) => {
                  reject(err);
                })
            }
          }
          if (!messageData || obtainedMessages.length >= limit) {
            debug_info('Resolving as enough messages found');
            debug_info('Final Number of messages obtained : ', obtainedMessages.length);
            resolve(obtainedMessages);
          }
        }).catch((err) => {
          debug_info("Error detected in recursive get ", err);
          reject(err);
        })
    });
  }

  #CreateMessageHeader() {
    let me = this;
    return new Promise((resolve, reject) => {
      const cmho = new mq.MQCMHO();

      mq.CrtMh(me.#hConn, cmho, function (err, mh) {
        if (err) {
          debug_warn('Error creating message header', err);
          reject(err);
        } else {
          resolve(mh);
        }
      });
    });
  }

  #DeleteMessageHeader(mh) {
    let me = this;
    return new Promise((resolve, reject) => {
      let dmho = new mq.MQDMHO();
      mq.DltMh(me.#hConn, mh, dmho, function (err) {
        if (err) {
          debug_warn('Error deleting message header', err);
        }
        // Potential memory leak, but functionally carry on.
        resolve();
      });
    });
  }

  #getSingleMessageProcess() {
    debug_info("Initiating process to get a single message");
    let me = this;
    let message = null;
    let msgHeader = null;
    return new Promise((resolve, reject) => {
      me.#CreateMessageHeader()
        .then((mh) => {
          msgHeader = mh;
          return me.#getSingleMessage(msgHeader);
        })
        .then((msg) => {
          message = msg;
          return me.#DeleteMessageHeader(msgHeader)
        })
        .then(() => {
          resolve(message);
        })
    });

  }

  #getSingleMessage(mh) {
    debug_info("Attempting to get a single message");
    let me = this;
    return new Promise((resolve, reject) => {
      let buf = Buffer.alloc(1024);

      let mqmd = new mq.MQMD();
      let gmo = me.#buildGMO(mh, MQC.MQGMO_NO_SYNCPOINT);

      mq.GetSync(me.#hQueue, mqmd, gmo, buf, (err, len) => {
        if (err) {
          if (err.mqrc == MQC.MQRC_NO_MSG_AVAILABLE) {
            debug_info("no more messages");
          } else {
            debug_warn('Error retrieving message', err);
          }
          debug_info('Resolving null from getSingleMessage');
          resolve(null);
        } else {
          me.#getTraceParent(mh)
            .then((tp) => {
              debug_info('Trace properties found in message header ', tp);
              if (mqmd.Format == "MQSTR") {
                // The Message from a Synchronouse GET is
                // a data buffer, which needs to be encoded
                // into a string, before the underlying
                // JSON object is extracted.
                debug_info("String data detected");

                let buffString = decoder.write(buf.slice(0, len))

                let msgObject = null;
                try {
                  msgObject = JSON.parse(buffString);
                  resolve({ ...msgObject, ...tp });
                } catch (err) {
                  debug_info("Error parsing json ", err);
                  debug_info("message <%s>", buffString);
                  resolve({ 'string_data': buffString, ...tp });
                }
              } else {
                debug_info("binary message: " + buf);
                resolve({ 'binary_data': buf, ...tp });
              }
            });
        }
      });
    });
  }

  // The options for a get that returns the message properties in a message
  // handle.
  #buildGMO(mh, syncpointOption) {
    let gmo = new mq.MQGMO();

    // Adding in Otel instrumentation adds in
    // extra RFH2 headers.
    gmo.OtelOpts.RemoveRFH2 = true;

    // Say that we want the properties to be returned via a
    // handle (as opposed to being in the message body with an RFH2
    // structure, or being ignored).
    gmo.Options = syncpointOption |
      MQC.MQGMO_NO_WAIT |
      MQC.MQGMO_CONVERT |
      MQC.MQGMO_PROPERTIES_IN_HANDLE |
      MQC.MQGMO_FAIL_IF_QUIESCING;

    // And set the handle that we want to use.
    gmo.MsgHandle = mh;

    return gmo;
  }

  #getRawMessage(mh) {
    let me = this;
    return new Promise((resolve, reject) => {
      let buf = Buffer.alloc(1024);

      let mqmd = new mq.MQMD();

      // Under syncpoint, so the message goes back on the queue if the
      // put that follows fails.
      let gmo = me.#buildGMO(mh, MQC.MQGMO_SYNCPOINT);

      mq.GetSync(me.#hQueue, mqmd, gmo, buf, (err, len) => {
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

  #setProperty(mh, name, value) {
    let me = this;
    return new Promise((resolve, reject) => {
      mq.SetMp(me.#hConn, mh, new mq.MQSMPO(), name, new mq.MQPD(), value, function (err) {
        if (err) {
          debug_warn('Error setting message property', err);
          reject(err);
        } else {
          resolve();
        }
      });
    });
  }

  #getTraceParent(mh) {
    return new Promise((resolve, reject) => {
      const impo = new mq.MQIMPO();
      const pd = new mq.MQPD();
      let propBuf = Buffer.alloc(1024);

      impo.Options = MQC.MQIMPO_CONVERT_VALUE | MQC.MQIMPO_INQ_FIRST;

      // Use "%" as a wildcard to get all properties
      mq.InqMp(this.#hConn, mh, impo, pd, constants.TRACE_PARENT_KEY, propBuf, (err, name, value, len, type) => {
        let tp = {};
        if (err) {
          if (err.mqrc == MQC.MQRC_PROPERTY_NOT_AVAILABLE) {
            debug_info("Trace parent property not found");
          } else {
            debug_info(formatErr(err));
          }
        } else {
          debug_info("Found property name  : %s", name);
          tp[constants.TRACE_PARENT_KEY] = value;
        }
        resolve(tp);
      });
    });
  }

  #openQueue(queue, openOptions) {
    let me = this;
    return new Promise(function resolver(resolve, reject) {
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

  #closeMQConnection() {
    debug_info('Closing connection');
    if (!this.#hQueue) {
      debug_warn('Closing queue connection attempt, when queue handle not known');
      return Promise.resolve();
    }
    return this.#closeQueue(this.#hQueue);
  }

  #closeQueue(hObj) {
    let me = this;
    return new Promise(function resolver(resolve, reject) {
      mq.Close(hObj, 0, function (err) {
        if (err) {
          me.reportError(err);
          reject(err);
        } else {
          debug_info("MQCLOSE successful");
          resolve();
        }
      });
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

// const mqConnection = new MQConnection();

module.exports = { MQConnection };
