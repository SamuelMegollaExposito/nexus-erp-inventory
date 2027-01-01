import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { inventoryApi } from '../api/endpoints';
import type { MovementType } from '../api/types';
import { useAuth } from '../auth/useAuth';
import { PageBody, PageHeader } from '../components/layout/Page';
import { MovementFormModal } from '../components/MovementFormModal';
import { MovementTypeLabel, StockChange } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { EmptyState, ErrorAlert, Pagination } from '../components/ui/Feedback';
import { FilterTabs } from '../components/ui/FilterTabs';
import { SectionSpinner } from '../components/ui/Spinner';
import { MOVEMENT_LABELS, formatDateTime } from '../lib/format';

const PAGE_SIZE = 20;

const TYPE_TABS: { label: string; value: MovementType | '' }[] = [
  { label: 'All', value: '' },
  ...(Object.keys(MOVEMENT_LABELS) as MovementType[]).map((value) => ({
    label: MOVEMENT_LABELS[value],
    value,
  })),
];

/** Immutable inventory audit trail with filters. */
export function MovementsPage() {
  const { hasRole } = useAuth();
  const canRegister = hasRole('ADMIN', 'WAREHOUSE_MANAGER');
  const [type, setType] = useState<MovementType | ''>('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);

  const params = { type: type || undefined, page, pageSize: PAGE_SIZE };
  const { data, isLoading, error } = useQuery({
    queryKey: ['movements', params],
    queryFn: () => inventoryApi.movements(params),
    placeholderData: keepPreviousData,
  });

  return (
    <>
      <PageHeader
        title="Movements"
        description="Every stock change, with who made it and why. The database rejects edits and deletions."
        actions={canRegister && <Button onClick={() => setOpen(true)}>Register movement</Button>}
      />

      <PageBody>
        <FilterTabs
          label="Movement type"
          options={TYPE_TABS}
          value={type}
          onChange={(value) => {
            setType(value);
            setPage(1);
          }}
        />

        {error && <ErrorAlert error={error} />}
        {isLoading ? (
          <SectionSpinner />
        ) : data && data.data.length > 0 ? (
          <>
            <div className="mt-8 relative overflow-x-auto">
              <table className="ledger">
                <thead>
                  <tr>
                    <th className="num">Units</th>
                    <th>Product</th>
                    <th>Type</th>
                    <th className="num">Before</th>
                    <th className="num">After</th>
                    <th>Reason</th>
                    <th>By</th>
                  </tr>
                </thead>
                <tbody>
                  {data.data.map((movement) => (
                    <tr key={movement.id}>
                      <td className="num w-16">
                        <StockChange quantity={movement.quantity} />
                      </td>
                      <td>
                        <p className="font-semibold leading-snug">{movement.productName}</p>
                        <p className="text-[15px] text-muted">{movement.productSku}</p>
                      </td>
                      <td>
                        <MovementTypeLabel type={movement.type} />
                      </td>
                      <td className="num text-muted">{movement.previousStock}</td>
                      <td className="num font-bold">{movement.resultingStock}</td>
                      <td className="min-w-52 max-w-xs">
                        {movement.orderId ? (
                          <Link to={`/orders/${movement.orderId}`} className="link">
                            {movement.reason}
                          </Link>
                        ) : (
                          movement.reason
                        )}
                      </td>
                      <td className="whitespace-nowrap">
                        <p className="leading-snug">{movement.userName}</p>
                        <p className="text-[15px] text-muted">
                          {formatDateTime(movement.createdAt)}
                        </p>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              page={data.meta.page}
              totalPages={data.meta.totalPages}
              total={data.meta.total}
              pageSize={data.meta.pageSize}
              onPageChange={setPage}
            />
          </>
        ) : (
          !error && (
            <div className="mt-8">
              <EmptyState title="No movements of this type" />
            </div>
          )
        )}
      </PageBody>

      {open && <MovementFormModal open onClose={() => setOpen(false)} />}
    </>
  );
}
