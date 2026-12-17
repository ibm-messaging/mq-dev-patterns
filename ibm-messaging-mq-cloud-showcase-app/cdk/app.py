#  Copyright 2022, 2026 IBM Corp.
#  Licensed under the Apache License, Version 2.0 (the 'License');
#  you may not use this file except in compliance with the License.
#  You may obtain a copy of the License at
#  http://www.apache.org/licenses/LICENSE-2.0
#  Unless required by applicable law or agreed to in writing, software
#  distributed under the License is distributed on an "AS IS" BASIS,
#  WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
#  See the License for the specific language governing permissions and
#  limitations under the License.

import os
import sys
import yaml
import aws_cdk as cdk
from dotenv import load_dotenv
from mq_stack import MqShowcaseStack

# Load .env from the project root
load_dotenv(dotenv_path=os.path.join(os.path.dirname(__file__), '..', '.env'))

app_password   = os.environ.get('APP_PASSWORD')
admin_password = os.environ.get('ADMIN_PASSWORD')

if not app_password or not admin_password:
    raise ValueError(
        'APP_PASSWORD and ADMIN_PASSWORD must be set in the .env file at the project root '
        'or as environment variables.'
    )

# Load stack configuration from mq-config.yaml
config_path = os.path.join(os.path.dirname(__file__), 'mq-config.yaml')
if not os.path.exists(config_path):
    raise FileNotFoundError(
        f'Configuration file not found: {config_path}\n'
        'Ensure mq-config.yaml exists in the cdk/ directory.'
    )
with open(config_path, 'r') as f:
    mq_config = yaml.safe_load(f)

app = cdk.App()

# TLS is off by default. Enable TLS between the backend and the queue manager with:
# npx cdk deploy -c tls=true or set TLS=true in the root .env file.
# Port 1414 stays closed to the internet(can only be opened for troubleshooting purposes with TLS enabled).
tls_flag    = app.node.try_get_context('tls') or os.environ.get('TLS', 'false')
tls_enabled = str(tls_flag).strip().lower() == 'true'

# Port 1414 (MQ MQI) on the load balancer is closed by default. Open it for remote
# runmqsc / MQ clients with:  npx cdk deploy -c remote_admin=true (or set REMOTE_ADMIN=true in the root .env file).
# Port 1414 is shared by DEV.ADMIN.SVRCONN and DEV.APP.SVRCONN, so remote_admin
# always turns TLS on, whether or not tls=true is also set. Exposing 1414 without TLS is not offered.
remote_admin_flag = app.node.try_get_context('remote_admin') or os.environ.get('REMOTE_ADMIN', 'false')
remote_admin      = str(remote_admin_flag).strip().lower() == 'true'
if remote_admin:
    if str(app.node.try_get_context('tls') or os.environ.get('TLS', '')).strip().lower() == 'false':
        print(
            'WARNING: remote_admin=true was set together with tls=false. '
            'TLS is always enabled when port 1414 is exposed, so tls=false is ignored.',
            file=sys.stderr,
        )
    tls_enabled = True

tls_cert = tls_key = None
if tls_enabled:
    root_dir = os.path.join(os.path.dirname(__file__), '..')
    tls_cert_path = os.path.join(root_dir, 'tls.crt')
    tls_key_path  = os.path.join(root_dir, 'tls.key')
    for path in (tls_cert_path, tls_key_path):
        if not os.path.exists(path):
            raise FileNotFoundError(
                f'TLS is enabled (tls=true or remote_admin=true), but {os.path.basename(path)} '
                'was not found in the project root. Add tls.crt and tls.key, or deploy '
                'without these flags.'
            )
    with open(tls_cert_path) as f:
        tls_cert = f.read()
    with open(tls_key_path) as f:
        tls_key = f.read()

MqShowcaseStack(
    app,
    'MqShowcaseStack',
    app_password=app_password,
    admin_password=admin_password,
    tls_cert=tls_cert,
    tls_key=tls_key,
    mq_config=mq_config,
    expose_mqi=remote_admin,
    env=cdk.Environment(
        account=os.environ.get('CDK_DEFAULT_ACCOUNT'),
        region=os.environ.get('CDK_DEFAULT_REGION'),
    ),
)

app.synth()
