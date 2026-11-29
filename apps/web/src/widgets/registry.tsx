'use client';

import type { ComponentType } from 'react';
import { ActiveProjectsWidget } from './active-projects/widget';
import { AvgIncomeWidget } from './avg-income/widget';
import { Categories2yWidget } from './categories-2y/widget';
import { Expenses2yWidget } from './expenses-2y/widget';
import { GarageWidget } from './garage/widget';
import { Spending6mWidget } from './spending-6m/widget';
import { TopCategoriesWidget } from './top-categories/widget';

/**
 * Overview widgets, in display order. `span`: columns on a 3-column desktop grid (phones: 1 column).
 * How to add one: .claude/skills/add-overview-widget/SKILL.md
 */
export const WIDGETS: {
  id: string;
  span: 1 | 2 | 3;
  Component: ComponentType;
}[] = [
  { id: 'avg-income', span: 1, Component: AvgIncomeWidget },
  { id: 'spending-6m', span: 1, Component: Spending6mWidget },
  { id: 'garage', span: 1, Component: GarageWidget },
  { id: 'active-projects', span: 1, Component: ActiveProjectsWidget },
  { id: 'top-categories', span: 1, Component: TopCategoriesWidget },
  { id: 'expenses-2y', span: 2, Component: Expenses2yWidget },
  { id: 'categories-2y', span: 3, Component: Categories2yWidget },
];

const SPAN = {
  1: '',
  2: 'lg:col-span-2',
  3: 'md:col-span-2 lg:col-span-3',
} as const;

export function WidgetGrid() {
  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {WIDGETS.map(({ id, span, Component }) => (
        <div key={id} className={SPAN[span]} data-widget={id}>
          <Component />
        </div>
      ))}
    </div>
  );
}
