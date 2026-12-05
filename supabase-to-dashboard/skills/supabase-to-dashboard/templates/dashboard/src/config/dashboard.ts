// The skill rewrites this file for each project: pages, metrics and the function behind each one.
// This example is a small online shop, used by `npm run demo`.
import type { DashboardConfig } from './types';

export const dashboard: DashboardConfig = {
  name: 'Demo Shop',
  pages: [
    {
      id: 'overview',
      title: 'Overview',
      icon: 'overview',
      metrics: [
        { kind: 'kpi', id: 'revenue', label: 'Revenue', fn: 'dash_kpi_revenue', format: 'money', currency: 'USD', help: 'Paid orders only, before refunds. From public.orders.' },
        { kind: 'kpi', id: 'orders', label: 'Orders', fn: 'dash_kpi_orders', help: 'Paid orders placed in the range.' },
        { kind: 'kpi', id: 'signups', label: 'New sign-ups', fn: 'dash_kpi_signups', help: 'New accounts in auth.users.' },
        { kind: 'kpi', id: 'aov', label: 'Average order', fn: 'dash_kpi_avg_order', format: 'money', currency: 'USD', help: 'Revenue divided by paid orders.' },
        { kind: 'series', id: 'revenue-chart', label: 'Revenue', fn: 'dash_series_revenue', format: 'money', currency: 'USD' },
        { kind: 'series', id: 'signups-chart', label: 'Sign-ups', fn: 'dash_series_signups', chart: 'bar' },
      ],
    },
    {
      id: 'users',
      title: 'Users',
      icon: 'users',
      metrics: [
        { kind: 'kpi', id: 'total-users', label: 'Total users', fn: 'dash_kpi_total_users', help: 'All accounts, compared with the total at the start of the range.' },
        { kind: 'kpi', id: 'active', label: 'Active users', fn: 'dash_kpi_active_users', help: 'People whose latest sign-in falls in the range.' },
        { kind: 'kpi', id: 'repeat', label: 'Repeat customers', fn: 'dash_kpi_repeat_customers', help: 'Customers with two or more paid orders.' },
        { kind: 'kpi', id: 'unconfirmed', label: 'Unconfirmed emails', fn: 'dash_kpi_unconfirmed', goodWhen: 'down', help: 'Signed up in the range but never confirmed their email.' },
        { kind: 'series', id: 'signups-trend', label: 'New sign-ups', fn: 'dash_series_signups' },
        { kind: 'breakdown', id: 'providers', label: 'Sign-in method', fn: 'dash_breakdown_auth_providers' },
        { kind: 'users', id: 'user-list', label: 'Latest users', fn: 'dash_list_users', help: 'Emails are masked.' },
      ],
    },
    {
      id: 'sales',
      title: 'Sales',
      icon: 'money',
      metrics: [
        { kind: 'kpi', id: 'revenue', label: 'Revenue', fn: 'dash_kpi_revenue', format: 'money', currency: 'USD' },
        { kind: 'kpi', id: 'orders', label: 'Orders', fn: 'dash_kpi_orders' },
        { kind: 'kpi', id: 'refunds', label: 'Refunds', fn: 'dash_kpi_refunds', format: 'money', currency: 'USD', goodWhen: 'down', help: 'Refunded orders in the range.' },
        { kind: 'kpi', id: 'refund-rate', label: 'Refund rate', fn: 'dash_kpi_refund_rate', format: 'percent', goodWhen: 'down' },
        { kind: 'series', id: 'orders-chart', label: 'Orders', fn: 'dash_series_orders', chart: 'bar' },
        { kind: 'breakdown', id: 'status', label: 'Order status', fn: 'dash_breakdown_order_status', usesRange: true },
        { kind: 'breakdown', id: 'top-products', label: 'Top products by units', fn: 'dash_breakdown_top_products', usesRange: true },
      ],
    },
    {
      id: 'storage',
      title: 'Storage',
      icon: 'storage',
      metrics: [
        { kind: 'kpi', id: 'storage-used', label: 'Storage used', fn: 'dash_kpi_storage_bytes', format: 'bytes', help: 'All buckets, compared with the start of the range.' },
        { kind: 'kpi', id: 'files', label: 'Files', fn: 'dash_kpi_storage_objects' },
        { kind: 'breakdown', id: 'buckets', label: 'Size by bucket', fn: 'dash_breakdown_buckets', format: 'bytes' },
      ],
    },
  ],
  health: {
    checkedAt: '2026-12-05T09:00:00Z',
    items: [
      { level: 'warn', title: 'Row Level Security is off on public.coupons', detail: 'Anyone with the public key can read this table. Turn RLS on and add policies.' },
      { level: 'info', title: 'public.orders.created_at has an index', detail: 'Charts on orders stay fast as the table grows.' },
    ],
  },
};
