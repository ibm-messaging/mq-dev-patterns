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

import { createRoot } from 'react-dom/client';
import '@ibm/plex/IBM-Plex-Sans-Condensed/fonts/split/woff2/IBMPlexSansCondensed-Light.css';
import '@ibm/plex/IBM-Plex-Sans-Condensed/fonts/split/woff2/IBMPlexSansCondensed-Regular.css';
import '@ibm/plex/IBM-Plex-Sans-Condensed/fonts/split/woff2/IBMPlexSansCondensed-SemiBold.css';
import './index.scss';
import App from './App';
import { HashRouter as Router } from 'react-router-dom';

const container = document.getElementById('root');
if (!container) {
  throw new Error('Root element #root not found in index.html');
}

createRoot(container).render(
  <Router>
    <App />
  </Router>
);
