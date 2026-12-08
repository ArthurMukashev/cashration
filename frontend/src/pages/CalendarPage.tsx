import { useEffect, useMemo, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Grid from '@mui/material/Grid';
import Typography from '@mui/material/Typography';
import Stack from '@mui/material/Stack';
import IconButton from '@mui/material/IconButton';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import CircularProgress from '@mui/material/CircularProgress';
import Alert from '@mui/material/Alert';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import { PageHeader } from '../components/PageHeader';
import { CategoryAvatar } from '../components/CategoryAvatar';
import { TransactionDialog } from '../components/TransactionDialog';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useDeleteTransaction, useLedger, useSettings, useToday, useTransactions } from '../api/hooks';
import { useFeedback } from '../context/FeedbackContext';
import { apiErrorMessage } from '../api/client';
import type { LedgerStatus, Transaction } from '../types';
import {
  WEEKDAY_LABELS,
  addMonths,
  compareMonths,
  daysInMonth,
  formatDateRu,
  formatMonthRu,
  formatTimeRu,
  monthFromDate,
  monthStartEnd,
} from '../utils/date';
import { formatMoney, parseCents } from '../utils/money';

interface MonthState {
  year: number;
  month: number;
}

interface TxDialogState {
  open: boolean;
  transaction?: Transaction | null;
  defaultDate?: string;
}

const STATUS_LABEL: Record<LedgerStatus, string> = {
  positive: 'Положительный',
  zero: 'Ноль',
  debt: 'Долг',
  projected: 'Прогноз',
};

const STATUS_COLOR: Record<LedgerStatus, 'success' | 'warning' | 'error' | 'default'> = {
  positive: 'success',
  zero: 'warning',
  debt: 'error',
  projected: 'default',
};

function cellColors(status: LedgerStatus) {
  switch (status) {
    case 'positive':
      return { background: 'rgba(22, 163, 74, 0.07)', border: 'rgba(22, 163, 74, 0.24)' };
    case 'zero':
      return { background: 'rgba(217, 119, 6, 0.08)', border: 'rgba(217, 119, 6, 0.26)' };
    case 'debt':
      return { background: 'rgba(220, 38, 38, 0.07)', border: 'rgba(220, 38, 38, 0.26)' };
    default:
      return { background: 'rgba(148, 163, 184, 0.07)', border: 'rgba(148, 163, 184, 0.22)' };
  }
}

export const CalendarPage = () => {
  const { data: today } = useToday();
  const { data: settings } = useSettings();
  const { notify } = useFeedback();
  const browserToday = new Date();
  const [month, setMonth] = useState<MonthState>({
    year: browserToday.getFullYear(),
    month: browserToday.getMonth() + 1,
  });
  const initialized = useRef(false);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [txDialog, setTxDialog] = useState<TxDialogState>({ open: false });
  const [deleteTarget, setDeleteTarget] = useState<Transaction | null>(null);
  const deleteMutation = useDeleteTransaction();

  useEffect(() => {
    if (today && !initialized.current) {
      setMonth(monthFromDate(today.date));
      initialized.current = true;
    }
  }, [today]);

  const { start, end } = monthStartEnd(month.year, month.month);
  const ledgerQuery = useLedger(start, end);
  const ledger = useMemo(() => ledgerQuery.data ?? [], [ledgerQuery.data]);
  const dayMap = useMemo(() => new Map(ledger.map((day) => [day.date, day])), [ledger]);
  const selectedQuery = useTransactions(
    selectedDate ? { from: selectedDate, to: selectedDate } : {},
    Boolean(selectedDate),
  );
  const selectedTransactions = selectedQuery.data ?? [];
  const selectedDay = selectedDate ? dayMap.get(selectedDate) ?? null : null;

  const currentMonth = today ? monthFromDate(today.date) : null;
  const timezone = settings?.timezone ?? 'Europe/Moscow';
  const isCurrentMonth = currentMonth
    ? compareMonths(month, currentMonth) === 0
    : false;
  const canGoNext = currentMonth ? compareMonths(month, currentMonth) < 0 : false;

  const summary = useMemo(() => {
    const spent = ledger.reduce((sum, day) => sum + parseCents(day.spent), 0);
    const mandatory = ledger.reduce((sum, day) => sum + parseCents(day.mandatory_spent), 0);
    const last = ledger[ledger.length - 1];
    const debtDays = ledger.filter((day) => day.status === 'debt').length;
    return {
      spent,
      mandatory,
      lastRemaining: last ? parseCents(last.remaining) : 0,
      debtDays,
    };
  }, [ledger]);

  const totalDays = daysInMonth(month.year, month.month);
  const firstWeekday = new Date(month.year, month.month - 1, 1).getDay();
  const offset = (firstWeekday + 6) % 7;
  const totalCells = Math.ceil((offset + totalDays) / 7) * 7;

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
        title="Календарь"
        subtitle="Остаток по дням: зелёный — сдача, жёлтый — ноль, красный — долг."
        action={
          <Button
            variant="outlined"
            size="small"
            onClick={() => currentMonth && setMonth(currentMonth)}
            disabled={isCurrentMonth || !currentMonth}
          >
            Сегодня
          </Button>
        }
      />

      <Card sx={{ mb: 3 }}>
        <CardContent sx={{ p: { xs: 2, sm: 2.5 } }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
            <IconButton
              aria-label="Предыдущий месяц"
              onClick={() => setMonth((prev) => addMonths(prev.year, prev.month, -1))}
            >
              <ChevronLeftIcon />
            </IconButton>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
              {formatMonthRu(month.year, month.month)}
            </Typography>
            <IconButton
              aria-label="Следующий месяц"
              onClick={() => setMonth((prev) => addMonths(prev.year, prev.month, 1))}
              disabled={!canGoNext}
            >
              <ChevronRightIcon />
            </IconButton>
          </Box>

          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
              gap: { xs: 0.5, sm: 1 },
              mb: 1,
            }}
          >
            {WEEKDAY_LABELS.map((label) => (
              <Typography
                key={label}
                variant="caption"
                color="text.secondary"
                align="center"
                sx={{ fontWeight: 600, py: 0.5 }}
              >
                {label}
              </Typography>
            ))}
          </Box>

          {ledgerQuery.isLoading && ledger.length === 0 ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
              <CircularProgress />
            </Box>
          ) : ledgerQuery.isError ? (
            <Alert severity="error" sx={{ my: 3 }}>
              Не удалось загрузить календарь.
            </Alert>
          ) : (
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
                gap: { xs: 0.5, sm: 1 },
              }}
            >
              {Array.from({ length: totalCells }).map((_, index) => {
                const dayNumber = index - offset + 1;
                if (dayNumber < 1 || dayNumber > totalDays) {
                  return <Box key={`empty-${index}`} sx={{ minHeight: { xs: 58, sm: 92 } }} />;
                }
                const date = `${month.year}-${String(month.month).padStart(2, '0')}-${String(dayNumber).padStart(2, '0')}`;
                const day = dayMap.get(date);
                const status = day?.status ?? 'projected';
                const colors = cellColors(status);
                const isToday = today?.date === date;
                return (
                  <Box
                    key={date}
                    role="button"
                    tabIndex={0}
                    aria-label={`${formatDateRu(date)}: остаток ${
                      day ? formatMoney(day.remaining) : 'нет данных'
                    }`}
                    onClick={() => day && setSelectedDate(date)}
                    onKeyDown={(event) => {
                      if ((event.key === 'Enter' || event.key === ' ') && day) {
                        event.preventDefault();
                        setSelectedDate(date);
                      }
                    }}
                    sx={{
                      minHeight: { xs: 58, sm: 92 },
                      borderRadius: 0,
                      p: { xs: 0.5, sm: 1 },
                      background: colors.background,
                      border: '1px solid',
                      borderColor: isToday ? 'primary.main' : colors.border,
                      borderStyle: status === 'projected' ? 'dashed' : 'solid',
                      boxShadow: isToday ? '0 0 0 2px rgba(37,99,235,0.16)' : 'none',
                      cursor: day ? 'pointer' : 'default',
                      transition: 'transform 0.15s ease, box-shadow 0.15s ease',
                      '&:hover': day
                        ? { transform: 'translateY(-2px)', boxShadow: '0 10px 20px -16px rgba(15,23,42,0.5)' }
                        : undefined,
                      '&:focus-visible': { outline: '2px solid #2563eb', outlineOffset: 1 },
                    }}
                  >
                    <Box
                      sx={{
                        position: 'relative',
                        display: 'flex',
                        justifyContent: 'center',
                        alignItems: 'center',
                      }}
                    >
                      <Typography
                        variant="caption"
                        sx={{ fontWeight: isToday ? 800 : 600, color: isToday ? 'primary.main' : 'text.secondary' }}
                      >
                        {dayNumber}
                      </Typography>
                      {status === 'debt' && day?.debt_amount ? (
                        <Chip
                          label={`−${formatMoney(day.debt_amount)}`}
                          size="small"
                          color="error"
                          sx={{
                            position: 'absolute',
                            right: 0,
                            top: 0,
                            height: 18,
                            fontSize: 10,
                            display: { xs: 'none', sm: 'inline-flex' },
                          }}
                        />
                      ) : null}
                    </Box>
                    {day ? (
                      <>
                        <Typography
                          variant="body2"
                          sx={{
                            fontWeight: 700,
                            fontSize: { xs: 10, sm: 15 },
                            mt: { xs: 0.25, sm: 0.75 },
                            whiteSpace: 'nowrap',
                            color:
                              status === 'debt'
                                ? 'error.main'
                                : status === 'zero'
                                  ? 'warning.dark'
                                  : status === 'projected'
                                    ? 'text.disabled'
                                    : 'success.dark',
                            lineHeight: 1.15,
                          }}
                        >
                          {formatMoney(day.remaining)}
                        </Typography>
                        {parseCents(day.mandatory_spent) > 0 ? (
                          <Typography
                            variant="caption"
                            sx={{
                              display: 'block',
                              color: 'text.secondary',
                              fontSize: { xs: 9, sm: 11 },
                              mt: 0.25,
                              whiteSpace: 'nowrap',
                            }}
                          >
                            обяз. {formatMoney(day.mandatory_spent)}
                          </Typography>
                        ) : null}
                      </>
                    ) : null}
                  </Box>
                );
              })}
            </Box>
          )}

          <Stack
            direction="row"
            spacing={1}
            flexWrap="wrap"
            useFlexGap
            sx={{ mt: 2, pt: 2, borderTop: '1px solid', borderColor: 'divider' }}
          >
            <LegendDot color="rgba(22, 163, 74, 0.5)" label="Сдача" />
            <LegendDot color="rgba(217, 119, 6, 0.55)" label="Ноль" />
            <LegendDot color="rgba(220, 38, 38, 0.5)" label="Долг" />
            <LegendDot color="rgba(148, 163, 184, 0.5)" label="Прогноз" />
          </Stack>
        </CardContent>
      </Card>

      <Grid container spacing={2.5}>
        <Grid item xs={6} md={3}>
          <SummaryCard label="Потрачено за месяц" value={formatMoney(summary.spent / 100)} />
        </Grid>
        <Grid item xs={6} md={3}>
          <SummaryCard label="Обязательные" value={formatMoney(summary.mandatory / 100)} />
        </Grid>
        <Grid item xs={6} md={3}>
          <SummaryCard
            label="Остаток на конец"
            value={formatMoney(summary.lastRemaining / 100)}
            tone={summary.lastRemaining < 0 ? 'error' : 'default'}
          />
        </Grid>
        <Grid item xs={6} md={3}>
          <SummaryCard
            label="Дней в долге"
            value={String(summary.debtDays)}
            tone={summary.debtDays > 0 ? 'error' : 'default'}
          />
        </Grid>
      </Grid>

      <Dialog
        open={Boolean(selectedDate)}
        onClose={() => setSelectedDate(null)}
        fullWidth
        maxWidth="sm"
      >
        {selectedDay && selectedDate ? (
          <>
            <DialogTitle sx={{ pb: 1 }}>
              {formatDateRu(selectedDate)}
              <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
                <Chip
                  size="small"
                  color={STATUS_COLOR[selectedDay.status]}
                  label={STATUS_LABEL[selectedDay.status]}
                />
                {selectedDay.is_future ? <Chip size="small" variant="outlined" label="Будущий день" /> : null}
              </Stack>
            </DialogTitle>
            <DialogContent>
              <Grid container spacing={1.5} sx={{ mb: 2 }}>
                <Grid item xs={6}>
                  <MiniStat label="Доступно" value={formatMoney(selectedDay.available)} />
                </Grid>
                <Grid item xs={6}>
                  <MiniStat label="Потрачено" value={formatMoney(selectedDay.spent)} />
                </Grid>
                <Grid item xs={6}>
                  <MiniStat
                    label="Остаток"
                    value={formatMoney(selectedDay.remaining)}
                    tone={parseCents(selectedDay.remaining) < 0 ? 'error' : 'default'}
                  />
                </Grid>
                <Grid item xs={6}>
                  <MiniStat label="Обязательные" value={formatMoney(selectedDay.mandatory_spent)} />
                </Grid>
              </Grid>

              <Divider sx={{ mb: 1.5 }} />
              <Typography variant="subtitle2" sx={{ mb: 1 }}>
                Траты этого дня
              </Typography>

              {selectedQuery.isLoading ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}>
                  <CircularProgress size={26} />
                </Box>
              ) : selectedTransactions.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                  Нет записанных трат.
                </Typography>
              ) : (
                <Stack divider={<Divider flexItem />}>
                  {selectedTransactions.map((item) => (
                    <Box key={item.id} sx={{ display: 'flex', alignItems: 'center', gap: 1.25, py: 1 }}>
                      <CategoryAvatar category={item.category} size={36} />
                      <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                        <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>
                          {item.comment || item.category.name}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {formatTimeRu(item.occurred_at, timezone)} · {item.category.name}
                        </Typography>
                      </Box>
                      <Typography variant="body2" sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}>
                        −{formatMoney(item.amount)}
                      </Typography>
                      <IconButton
                        size="small"
                        aria-label="Изменить"
                        onClick={() => setTxDialog({ open: true, transaction: item })}
                      >
                        <EditIcon fontSize="small" />
                      </IconButton>
                      <IconButton
                        size="small"
                        aria-label="Удалить"
                        color="error"
                        onClick={() => setDeleteTarget(item)}
                      >
                        <DeleteOutlineIcon fontSize="small" />
                      </IconButton>
                    </Box>
                  ))}
                </Stack>
              )}
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2.5 }}>
              <Button onClick={() => setSelectedDate(null)} color="inherit">
                Закрыть
              </Button>
              <Button
                variant="contained"
                startIcon={<AddIcon />}
                disabled={selectedDay.is_future}
                onClick={() => setTxDialog({ open: true, defaultDate: selectedDate })}
              >
                Добавить трату
              </Button>
            </DialogActions>
          </>
        ) : null}
      </Dialog>

      <TransactionDialog
        open={txDialog.open}
        initial={txDialog.transaction ?? null}
        defaultDate={txDialog.defaultDate}
        onClose={() => setTxDialog({ open: false })}
        onSaved={() => {
          if (selectedDate) {
            selectedQuery.refetch();
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Удалить трату?"
        message={deleteTarget ? `Удалить «${deleteTarget.comment || deleteTarget.category.name}»?` : ''}
        loading={deleteMutation.isPending}
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </>
  );
};

function SummaryCard({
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
          sx={{ fontWeight: 700, mt: 0.25, color: tone === 'error' ? 'error.main' : 'text.primary' }}
        >
          {value}
        </Typography>
      </CardContent>
    </Card>
  );
}

function MiniStat({
  label,
  value,
  tone = 'default',
}: {
  label: string;
  value: string;
  tone?: 'default' | 'error';
}) {
  return (
    <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: '#f8fafc' }}>
      <Typography variant="caption" color="text.secondary">
        {label}
      </Typography>
      <Typography
        variant="body1"
        sx={{ fontWeight: 700, color: tone === 'error' ? 'error.main' : 'text.primary' }}
      >
        {value}
      </Typography>
    </Box>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
      <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: color }} />
      <Typography variant="caption" color="text.secondary">
        {label}
      </Typography>
    </Box>
  );
}
