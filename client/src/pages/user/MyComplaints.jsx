import { useState } from 'react';
import { Link } from 'react-router-dom';
import useComplaints from '../../hooks/useComplaints';
import useFetch from '../../hooks/useFetch';

import PageHeader from '../../components/PageHeader';
import ComplaintFilters from '../../components/ComplaintFilters';
import ComplaintTable from '../../components/ComplaintTable';
import Pagination from '../../components/Pagination';
import EmptyState from '../../components/EmptyState';
import Spinner from '../../components/Spinner';

const INITIAL = {
  q: '',
  status: '',
  priority: '',
  category: '',
  page: 1,
  limit: 10,
  sort: '-createdAt',
};

export default function MyComplaints() {
  const [filters, setFilters] = useState(INITIAL);
  const { data: categories } = useFetch('/categories');
  const { items, meta, loading, error } = useComplaints(filters);

  // The server scopes this list to the signed-in reporter, so there is no
  // `createdBy` filter to send — and no way to widen it from the client.
  const patch = (next) => setFilters((f) => ({ ...f, ...next }));
  const hasFilters = Boolean(
    filters.q || filters.status || filters.priority || filters.category
  );

  return (
    <>
      <PageHeader title="My complaints" subtitle="Everything you have reported.">
        <Link to="/complaints/new" className="btn btn-primary btn-sm">
          Report a problem
        </Link>
      </PageHeader>

      <ComplaintFilters
        value={filters}
        onChange={patch}
        categories={categories ?? []}
        total={meta.total}
        loading={loading}
      />

      <div className="card overflow-hidden">
        {loading && items.length === 0 ? (
          <div className="flex justify-center py-14">
            <Spinner label="Loading your complaints" />
          </div>
        ) : error ? (
          <p className="px-4 py-10 text-center text-sm text-[color:var(--status-critical)]">
            {error}
          </p>
        ) : items.length === 0 ? (
          <EmptyState
            title={hasFilters ? 'Nothing matches those filters' : 'No complaints yet'}
            message={
              hasFilters
                ? 'Try clearing a filter or searching for something else.'
                : 'When something breaks, report it here and you can follow it all the way to the repair.'
            }
            actionLabel={hasFilters ? 'Clear filters' : 'Report a problem'}
            actionTo={hasFilters ? undefined : '/complaints/new'}
            onAction={hasFilters ? () => setFilters(INITIAL) : undefined}
          />
        ) : (
          <>
            <ComplaintTable complaints={items} />
            <Pagination
              page={meta.page}
              pages={meta.pages}
              total={meta.total}
              limit={meta.limit}
              onChange={(page) => patch({ page })}
            />
          </>
        )}
      </div>
    </>
  );
}
