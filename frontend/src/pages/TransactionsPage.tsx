import { useEffect, useMemo, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Grid from '@mui/material/Grid';
import Typography from '@mui/material/Typography';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import TextField from '@mui/material/TextField';
import MenuItem from '@mui/material/MenuItem';
import Divider from '@mui/material/Divider';
import Chip from '@mui/material/Chip';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import CircularProgress from '@mui/material/CircularProgress';
import Alert from '@mui/material/Alert';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import { PageHeader } from '../components/PageHeader';
import { CategoryAvatar } from '../components/CategoryAvatar';
import { TransactionDialog } from '../components/TransactionDialog';
import { ConfirmDialog } from '../components/ConfirmDialog';
import {
  useCategories,
  useDeleteTransaction,
  useSettings,
  useToday,
  useTransactions,
} from '../api/hooks';
import { useFeedback } from '../context/FeedbackContext';
import { apiErrorMessage } from '../api/client';
import type { Transaction } from '../types';
import {
  formatDateRu,
  formatTimeRu,
  localDateOf,
  monthFromDate,
  monthStartEnd,
} from '../utils/date';
import { formatMoney, parseCents } from '../utils/money';

type LimitFilter = 'all' | 'limit' | 'mandatory';

export const TransactionsPage = () => {
  const { notify } = useFeedback();
  const { data: today } = useToday();
  const { data: settings } = useSettings();
  const { data: categories = [] } = useCategories(true);
  const deleteMutation = useDeleteTransaction();

  const browserMonth = monthFromDate(
    `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-01`,
  );
  const browserRange = monthStartEnd(browserMonth.year, browserMonth.month);
  const [from, setFrom] = useState(browserRange.start);
  const [to, setTo] = useState(browserRange.end);
  const [category, setCategory] = useState('all');
  const [limitFilter, setLimitFilter] = useState<LimitFilter>('all');
  const initialized = useRef(false);
  const [dialog, setDialog] = useState<{ open: boolean; transaction: Transaction | null }>({
    open: false,
    transaction: null,
  });
  const [deleteTarget, setDeleteTarget] = useState<Transaction | null>(null);

  useEffect(() => {
    if (today && !initialized.current) {
      const month = monthFromDate(today.date);
      const range = monthStartEnd(month.year, month.month);
      setFrom(range.start);
      setTo(range.end);
      initialized.current = true;
    }
  }, [today]);

  const filters = useMemo(
    () => ({
      from: from || undefined,
      to: to || undefined,
      category: category === 'all' ? undefined : category,
      affects_limit: limitFilter === 'all' ? undefined : limitFilter === 'limit',
    }),
    [from, to, category, limitFilter],
  );

  const transactionsQuery = useTransactions(filters);
  const transactions = useMemo(() => transactionsQuery.data ?? [], [transactionsQuery.data]);
  const timezone = settings?.timezone ?? 'Europe/Moscow';

  const groups = useMemo(() => {
    const map = new Map<string, Transaction[]>();
    transactions.forEach((item) => {
      const date = localDateOf(item.occurred_at, timezone);
      const bucket = map.get(date) ?? [];
      bucket.push(item);
      map.set(date, bucket);
    });
    return Array.from(map.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([date, items]) => ({
        date,
        items: [...items].sort((a, b) => b.occurred_at.localeCompare(a.occurred_at)),
      }));
  }, [transactions, timezone]);

  const totals = useMemo(() => {
    let optional = 0;
    let mandatory = 0;
    transactions.forEach((item) => {
      if (item.category.affects_limit) {
        optional += parseCents(item.amount);
      } else {
        mandatory += parseCents(item.amount);
      }
    });
    return { optional, mandatory, total: optional + mandatory };
  }, [transactions]);

  const resetRange = () => {
    if (today) {
      const month = monthFromDate(today.date);
      const range = monthStartEnd(month.year, month.month);
      setFrom(range.start);
      setTo(range.end);
    }
    setCategory('all');
    setLimitFilter('all');
  };

  const handleDelete = async () => {
    if (!deleteTarget) {
      return;
    }
    try {
      await deleteMutation.mutateAsync(deleteTarget.id);
      notify('Трата удалена');
      setDeleteTarget(null);
    } catch (error) {
      notify(apiErrorMessage(error, 'Не удалось удалить трату'), 'error');
    }
  };

  return (
    <>
      <PageHeader
        title="Все траты"
        subtitle="Фильтры по датам, категориям и влиянию на дневной лимит."
        action={
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => setDialog({ open: true, transaction: null })}
          >
            Добавить трату
          </Button>
        }
      />

      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Grid container spacing={2} alignItems="center">
            <Grid item xs={12} sm={6} md={3}>
              <TextField
                fullWidth
                label="С даты"
                type="date"
                value={from}
                onChange={(event) => setFrom(event.target.value)}
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <TextField
                fullWidth
                label="По дату"
                type="date"
                value={to}
                onChange={(event) => setTo(event.target.value)}
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <TextField
                fullWidth
                select
                label="Категория"
                value={category}
                onChange={(event) => setCategory(event.target.value)}
              >
                <MenuItem value="all">Все категории</MenuItem>
                {categories.map((item) => (
                  <MenuItem key={item.id} value={item.id}>
                    {item.icon} {item.name}
                    {item.archived ? ' (архив)' : ''}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <Button
                fullWidth
                variant="outlined"
                startIcon={<RestartAltIcon />}
                onClick={resetRange}
                sx={{ height: 40 }}
              >
                Текущий месяц
              </Button>
            </Grid>
            <Grid item xs={12}>
              <ToggleButtonGroup
                exclusive
                size="small"
                value={limitFilter}
                onChange={(_, value: LimitFilter | null) => {
                  if (value) {
                    setLimitFilter(value);
                  }
                }}
                aria-label="Фильтр по влиянию на лимит"
              >
                <ToggleButton value="all">Все траты</ToggleButton>
                <ToggleButton value="limit">Влияют на лимит</ToggleButton>
                <ToggleButton value="mandatory">Обязательные</ToggleButton>
              </ToggleButtonGroup>
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={4}>
          <SummaryTile label="Всего трат" value={formatMoney(totals.total / 100)} />
        </Grid>
        <Grid item xs={6} sm={4}>
          <SummaryTile label="На дневной лимит" value={formatMoney(totals.optional / 100)} tone="error" />
        </Grid>
        <Grid item xs={6} sm={4}>
          <SummaryTile label="Обязательные" value={formatMoney(totals.mandatory / 100)} />
        </Grid>
      </Grid>

      <Card>
        <CardContent>
          {transactionsQuery.isLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
              <CircularProgress />
            </Box>
          ) : transactionsQuery.isError ? (
            <Alert severity="error">Не удалось загрузить траты.</Alert>
          ) : groups.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 8 }}>
              <ReceiptLongIcon sx={{ fontSize: 48, color: 'text.disabled', mb: 1 }} />
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                По выбранным фильтрам трат нет.
              </Typography>
              <Button
                variant="contained"
                startIcon={<AddIcon />}
                onClick={() => setDialog({ open: true, transaction: null })}
              >
                Добавить трату
              </Button>
            </Box>
          ) : (
            <Stack spacing={2.5} divider={<Divider flexItem />}>
              {groups.map((group) => {
                const groupTotal = group.items.reduce(
                  (sum, item) => sum + parseCents(item.amount),
                  0,
                );
                return (
                  <Box key={group.date}>
                    <Box
                      sx={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 2,
                        mb: 1,
                      }}
                    >
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                          {formatDateRu(group.date)}
                        </Typography>
                        <Chip size="small" variant="outlined" label={`${group.items.length}`} />
                      </Box>
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>
                        −{formatMoney(groupTotal / 100)}
                      </Typography>
                    </Box>
                    <Stack divider={<Divider flexItem />}>
                      {group.items.map((item) => (
                        <Box
                          key={item.id}
                          sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 1.25 }}
                        >
                          <CategoryAvatar category={item.category} size={40} />
                          <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                            <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>
                              {item.comment || item.category.name}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {formatTimeRu(item.occurred_at, timezone)} · {item.category.name}
                              {!item.category.affects_limit ? ' · обязательная' : ''}
                            </Typography>
                          </Box>
                          <Typography
                            variant="body2"
                            sx={{
                              fontWeight: 700,
                              whiteSpace: 'nowrap',
                              color: item.category.affects_limit ? 'error.main' : 'text.secondary',
                            }}
                          >
                            −{formatMoney(item.amount)}
                          </Typography>
                          <IconButton
                            size="small"
                            aria-label="Изменить трату"
                            onClick={() => setDialog({ open: true, transaction: item })}
                          >
                            <EditIcon fontSize="small" />
                          </IconButton>
                          <IconButton
                            size="small"
                            color="error"
                            aria-label="Удалить трату"
                            onClick={() => setDeleteTarget(item)}
                          >
                            <DeleteOutlineIcon fontSize="small" />
                          </IconButton>
                        </Box>
                      ))}
                    </Stack>
                  </Box>
                );
              })}
            </Stack>
          )}
        </CardContent>
      </Card>

      <TransactionDialog
        open={dialog.open}
        initial={dialog.transaction}
        defaultDate={today?.date}
        onClose={() => setDialog({ open: false, transaction: null })}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Удалить трату?"
        message={
          deleteTarget
            ? `«${deleteTarget.comment || deleteTarget.category.name}» на ${formatMoney(deleteTarget.amount)}. Леджер пересчитается.`
            : ''
        }
        loading={deleteMutation.isPending}
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </>
  );
};

function SummaryTile({
  label,
  value,
  tone = 'default',
}: {
  label: string;
  value: string;
  tone?: 'default' | 'error';
}) {
  return (
    <Card>
      <CardContent sx={{ py: 1.75 }}>
        <Typography variant="caption" color="text.secondary">
          {label}
        </Typography>
        <Typography
          variant="h6"
          sx={{ fontWeight: 700, color: tone === 'error' ? 'error.main' : 'text.primary' }}
        >
          {value}
        </Typography>
      </CardContent>
    </Card>
  );
}
