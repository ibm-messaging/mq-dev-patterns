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

// Tests the page footer: the page-level contentinfo landmark, the two labelled
// groups (customer statistics and benefits), their lists, and the decorative
// icon on each point.

import { render, screen, within } from '@testing-library/react';
import PageFooter from './PageFooter';

describe('PageFooter', () => {
  it('renders a page-level contentinfo landmark', () => {
    render(<PageFooter />);

    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
  });

  it('shows the customer statistics under their heading', () => {
    render(<PageFooter />);

    const group = screen.getByRole('region', {
      name: 'Thousands of businesses worldwide depend on IBM MQ',
    });
    const items = within(group).getAllByRole('listitem');

    expect(
      within(group).getByRole('heading', {
        level: 2,
        name: 'Thousands of businesses worldwide depend on IBM MQ',
      })
    ).toBeInTheDocument();
    expect(items.map((item) => item.textContent)).toEqual([
      '90% of the top 100 global banks',
      '73% of the Fortune 100',
      '80% of the top 20 telecommunications companies',
    ]);
  });

  it('shows the benefits under their heading', () => {
    render(<PageFooter />);

    const group = screen.getByRole('region', { name: 'Benefits' });
    const items = within(group).getAllByRole('listitem');

    expect(
      within(group).getByRole('heading', { level: 2, name: 'Benefits' })
    ).toBeInTheDocument();
    expect(items.map((item) => item.textContent)).toEqual([
      'Insulate your business from risks',
      'Simple multi-style messaging',
      '24x7x365 technical support',
    ]);
  });

  it('gives every point an icon that is hidden from assistive technology', () => {
    render(<PageFooter />);

    const items = screen.getAllByRole('listitem');

    expect(items).toHaveLength(6);
    items.forEach((item) => {
      expect(item.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    });
  });
});
