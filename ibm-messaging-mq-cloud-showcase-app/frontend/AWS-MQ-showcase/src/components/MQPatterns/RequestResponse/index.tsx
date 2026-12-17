/**
 * Copyright 2022, 2026 IBM Corp.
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

import { Grid, Column } from '@carbon/react';
import './index.scss';
import Flow from './map';
import useStore from './store';
import useQueueDepthPoller from '../../../hooks/useQueueDepthPoller';

const RequestResponseIndex = () => {
  useQueueDepthPoller(useStore);
  return (
    <Grid condensed>
      <Column md={8} lg={16} sm={4}>
        <div className="flow-container">
          <Flow />
        </div>
      </Column>
    </Grid>
  );
};

export default RequestResponseIndex;
