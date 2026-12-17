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
import {
  BankVault,
  CellTower,
  Chat,
  CustomerService,
  Enterprise,
  ManageProtection,
} from '@carbon/react/icons';

const FOOTER_GROUPS = [
  {
    id: 'page-footer-adoption-heading',
    heading: 'Thousands of businesses worldwide depend on IBM MQ',
    points: [
      { Icon: BankVault, text: '90% of the top 100 global banks' },
      { Icon: Enterprise, text: '73% of the Fortune 100' },
      {
        Icon: CellTower,
        text: '80% of the top 20 telecommunications companies',
      },
    ],
  },
  {
    id: 'page-footer-benefits-heading',
    heading: 'Benefits',
    points: [
      { Icon: ManageProtection, text: 'Insulate your business from risks' },
      { Icon: Chat, text: 'Simple multi-style messaging' },
      { Icon: CustomerService, text: '24x7x365 technical support' },
    ],
  },
];

const PageFooter = () => (
  <footer className="page-footer">
    <Grid className="page-footer__grid" condensed>
      {FOOTER_GROUPS.map(({ id, heading, points }) => (
        <Column
          key={id}
          as="section"
          lg={8}
          md={8}
          sm={4}
          className="page-footer__group"
          aria-labelledby={id}>
          <h2 id={id} className="page-footer__heading">
            {heading}
          </h2>
          <ul className="page-footer__list">
            {points.map(({ Icon, text }) => (
              <li key={text} className="page-footer__item">
                <Icon size={24} className="page-footer__icon" aria-hidden />
                <span>{text}</span>
              </li>
            ))}
          </ul>
        </Column>
      ))}
    </Grid>
  </footer>
);

export default PageFooter;
