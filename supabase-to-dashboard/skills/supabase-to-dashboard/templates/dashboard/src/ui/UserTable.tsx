import { useEffect, useState } from 'react';
import type { UsersMetric } from '../config/types';
import { getUsers } from '../lib/data';
import { formatFull } from '../lib/format';
import { useData } from '../lib/useData';
import { Empty, ErrorState, Skeleton } from './State';
import { Icon } from './Icon';

const PAGE_SIZE = 25;

export function UserTable({ metric }: { metric: UsersMetric }) {
  const [page, setPage] = useState(0);
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');

  // Wait for typing to pause before searching.
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(input.trim());
      setPage(0);
    }, 350);
    return () => clearTimeout(t);
  }, [input]);

  const { data, error, loading, retry } = useData(`users:${metric.fn}:${page}:${search}`, () => getUsers(metric, page, PAGE_SIZE, search));
  const pages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;
  const date = (d: Date | null) => (d ? d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '—');

  return (
    <div>
      <div className="table-tools">
        <label className="sr-only" htmlFor={`search-${metric.id}`}>Search by the start of an email</label>
        <input
          id={`search-${metric.id}`}
          className="input"
          type="search"
          placeholder="Search by the start of an email"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          autoComplete="off"
          spellCheck={false}
        />
      </div>

      {error ? (
        <ErrorState error={error} onRetry={retry} />
      ) : loading && !data ? (
        <div style={{ display: 'grid', gap: 10 }}>
          {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} height={20} />)}
        </div>
      ) : data && data.rows.length === 0 ? (
        <Empty title={search ? 'No users match that search' : 'No users yet'} />
      ) : data ? (
        <>
          <div className="table-wrap fade-in">
            <table>
              <thead>
                <tr>
                  <th scope="col">Email (masked)</th>
                  <th scope="col" className="num">Signed up</th>
                  <th scope="col" className="num">Last sign-in</th>
                </tr>
              </thead>
              <tbody>
                {data.rows.map((u) => (
                  <tr key={u.id}>
                    <td>{u.email ?? <span className="muted">No email</span>}</td>
                    <td className="num">{date(u.createdAt)}</td>
                    <td className="num">{date(u.lastSignInAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="pager">
            <span className="num">
              {formatFull(data.total)} users · page {formatFull(page + 1)} of {formatFull(pages)}
            </span>
            <div className="pager-btns">
              <button className="btn btn-icon" onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0} aria-label="Previous page">
                <Icon name="chevron-left" />
              </button>
              <button className="btn btn-icon" onClick={() => setPage((p) => p + 1)} disabled={page + 1 >= pages} aria-label="Next page">
                <Icon name="chevron-right" />
              </button>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
