import { keepPreviousData, useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import { Lock, Plus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { inventoryApi } from '../api/endpoints';
import type { MovementType } from '../api/types';
import { useAuth } from '../auth/useAuth';
import { MovementFormModal } from '../components/MovementFormModal';
import { MovementTypeBadge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState, ErrorAlert, PageHeader, Pagination } from '../components/ui/Feedback';
import { Select } from '../components/ui/Form';
import { SectionSpinner } from '../components/ui/Spinner';
import { MOVEMENT_LABELS, formatDateTime, formatSigned } from '../lib/format';

const PAGE_SIZE = 20;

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
        title="Inventory movements"
        description="Append-only audit trail: every stock change with its before/after levels, reason and author."
        actions={
          canRegister && (
            <Button icon={<Plus className="h-4 w-4" />} onClick={() => setOpen(true)}>
              Register movement
            </Button>
          )
        }
      />

      <Card bodyClassName="p-0">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          <Select
            className="sm:w-64"
            value={type}
            onChange={(e) => {
              setType(e.target.value as MovementType | '');
              setPage(1);
            }}
          >
            <option value="">All movement types</option>
            {(Object.keys(MOVEMENT_LABELS) as MovementType[]).map((value) => (
              <option key={value} value={value}>
                {MOVEMENT_LABELS[value]}
              </option>
            ))}
          </Select>
          <p className="flex items-center gap-1.5 text-xs text-slate-500">
            <Lock className="h-3.5 w-3.5" /> Records cannot be edited or deleted (enforced by the
            database)
          </p>
        </div>

        {error && (
          <div className="p-4">
            <ErrorAlert error={error} />
          </div>
        )}

        {isLoading ? (
          <SectionSpinner />
        ) : data && data.data.length > 0 ? (
          <>
            <div className="overflow-x-auto">
              <table className="table-base">
                <thead>
                  <tr>
                    <th>Timestamp</th>
                    <th>Product</th>
                    <th>Type</th>
                    <th className="text-right">Change</th>
                    <th className="text-right">Before → After</th>
                    <th>Reason</th>
                    <th>User</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.data.map((movement) => (
                    <tr key={movement.id}>
                      <td className="whitespace-nowrap text-slate-500">
                        {formatDateTime(movement.createdAt)}
                      </td>
                      <td>
                        <p className="font-medium text-slate-900">{movement.productName}</p>
                        <p className="font-mono text-xs text-slate-500">{movement.productSku}</p>
                      </td>
                      <td>
                        <MovementTypeBadge type={movement.type} />
                      </td>
                      <td
                        className={clsx(
                          'text-right font-semibold tabular-nums',
                          movement.quantity > 0 ? 'text-emerald-600' : 'text-rose-600',
                        )}
                      >
                        {formatSigned(movement.quantity)}
                      </td>
                      <td className="text-right tabular-nums text-slate-600">
                        {movement.previousStock} → {movement.resultingStock}
                      </td>
                      <td className="max-w-xs truncate" title={movement.reason}>
                        {movement.orderId ? (
                          <Link
                            to={`/orders/${movement.orderId}`}
                            className="font-medium text-brand-600 hover:text-brand-700"
                          >
                            {movement.reason}
                          </Link>
                        ) : (
                          movement.reason
                        )}
                      </td>
                      <td>{movement.userName}</td>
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
          <EmptyState title="No movements match this filter" />
        )}
      </Card>

      {open && <MovementFormModal open onClose={() => setOpen(false)} />}
    </>
  );
}
