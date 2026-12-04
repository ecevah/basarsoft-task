import type { ReactNode } from 'react';
import type { ButtonProps } from '@mantine/core';
import { IconChevronDown } from '@tabler/icons-react';

export const ICON = { size: 18, stroke: 1.8 };

/**
 * Shared look of every toolbar button: icon + label, the label hidden on narrower screens (CSS `.toolbar-label`),
 * so `aria-label` keeps the accessible name. `active` is set only for tool toggles (it becomes `aria-pressed`);
 * `menu` adds a chevron for buttons that open a dropdown. Idle buttons are soft grey chips, the active tool is
 * filled blue (colours in app.css, `.toolbar-button`).
 */
export function toolbarButton(icon: ReactNode, label: string, active?: boolean, menu = false): ButtonProps & { 'aria-label': string; 'aria-pressed'?: boolean; title: string; children: ReactNode } {
  return {
    variant: active ? 'filled' : 'default',
    leftSection: icon,
    rightSection: menu ? <IconChevronDown size={14} className="toolbar-chevron" /> : undefined,
    'aria-label': label,
    title: label, // hover tooltip; needed where the label is hidden
    'aria-pressed': active,
    className: 'toolbar-button',
    children: <span className="toolbar-label">{label}</span>,
  };
}
