import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Typography from '@mui/material/Typography';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Divider from '@mui/material/Divider';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Alert from '@mui/material/Alert';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import TextField from '@mui/material/TextField';
import MenuItem from '@mui/material/MenuItem';
import InputAdornment from '@mui/material/InputAdornment';
import Grid from '@mui/material/Grid';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import WorkOutlineIcon from '@mui/icons-material/WorkOutline';
import CardGiftcardIcon from '@mui/icons-material/CardGiftcard';
import MoreHorizIcon from '@mui/icons-material/MoreHoriz';
import PaymentsIcon from '@mui/icons-material/Payments';
import { PageHeader } from '../components/PageHeader';
import { ConfirmDialog } from '../components/ConfirmDialog';
import {
  useCreateIncome,
  useDeleteIncome,
  useIncomes,
  useToday,
  useUpdateIncome,
} from '../api/hooks';
import { useFeedback } from '../context/FeedbackContext';
import { apiErrorMessage } from '../api/client';
import type { IncomeEntry, IncomeSource } from '../types';
import {
  addMonths,
  formatDateRu,
  formatMonthRu,
  monthFromDate,
  monthStartEnd,
} from '../utils/date';
import { centsToString, formatMoney, parseCents } from '../utils/money';

const SOURCE_LABEL: Record<IncomeSource, string> = {
  salary: 'Зарплата',
  bonus: 'Премия',
  other: 'Другое',
};

const SOURCE_ICON: Record<IncomeSource, ReactNode> = {
  salary: <WorkOutlineIcon fontSize="small" />,
  bonus: <CardGiftcardIcon fontSize="small" />,
  other: <MoreHorizIcon fontSize="small" />,
};

const incomeSchema = z.object({
  amount: z
    .string()
    .min(1, 'Введите сумму')
    .refine((value) => {
      const cents = parseCents(value);
      return Number.isFinite(cents) && cents > 0;
    }, 'Сумма должна быть больше 0'),
  received_date: z.string().min(1, 'Укажите дату'),
  source: z.enum(['salary', 'bonus', 'other']),
  comment: z.string().max(500, 'Не больше 500 символов'),
});

type IncomeFormValues = z.infer<typeof incomeSchema>;

interface IncomeDialogProps {
  open: boolean;
  initial: IncomeEntry | null;
  defaultDate: string;
  onClose: () => void;
}

const IncomeDialog = ({ open, initial, defaultDate, onClose }: IncomeDialogProps) => {
  const createMutation = useCreateIncome();
  const updateMutation = useUpdateIncome();
  const { notify } = useFeedback();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const resetKey = useRef('');

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<IncomeFormValues>({
    resolver: zodResolver(incomeSchema),
    defaultValues: {
      amount: '',
      received_date: defaultDate,
      source: 'salary',
      comment: '',
    },
  });

  useEffect(() => {
    if (!open) {
      resetKey.current = '';
      return;
    }
    const key = `${initial?.id ?? 'new'}|${defaultDate}`;
    if (resetKey.current === key) {
      return;
    }
    resetKey.current = key;
    setSubmitError(null);
    reset({
      amount: initial?.amount ?? '',
      received_date: initial?.received_date ?? defaultDate,
      source: initial?.source ?? 'salary',
      comment: initial?.comment ?? '',
    });
  }, [open, initial, defaultDate, reset]);

  const submit = handleSubmit(async (values) => {
    setSubmitError(null);
    try {
      const payload = {
        amount: centsToString(parseCents(values.amount)),
        received_date: values.received_date,
        source: values.source,
        comment: values.comment?.trim() ?? '',
      };
      if (initial) {
        await updateMutation.mutateAsync({ id: initial.id, input: payload });
        notify('Доход обновлён');
      } else {
        await createMutation.mutateAsync(payload);
        notify('Доход добавлен');
      }
      onClose();
    } catch (error) {
      setSubmitError(apiErrorMessage(error, 'Не удалось сохранить доход'));
    }
  });

  const busy = isSubmitting || createMutation.isPending || updateMutation.isPending;

  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle>{initial ? 'Изменить доход' : 'Новый доход'}</DialogTitle>
      <Box component="form" onSubmit={submit} noValidate>
        <DialogContent>
          <Grid container spacing={2} sx={{ pt: 1 }}>
            <Grid item xs={12} sm={5}>
              <Controller
                name="amount"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    autoFocus
                    fullWidth
                    label="Сумма"
                    placeholder="0,00"
                    inputMode="decimal"
                    error={Boolean(errors.amount)}
                    helperText={errors.amount?.message}
                    InputProps={{ endAdornment: <InputAdornment position="end">₽</InputAdornment> }}
                  />
                )}
              />
            </Grid>
            <Grid item xs={12} sm={7}>
              <Controller
                name="source"
                control={control}
                render={({ field }) => (
                  <TextField {...field} select fullWidth label="Источник">
                    <MenuItem value="salary">Зарплата</MenuItem>
                    <MenuItem value="bonus">Премия</MenuItem>
                    <MenuItem value="other">Другое</MenuItem>
                  </TextField>
                )}
              />
            </Grid>
            <Grid item xs={12}>
              <Controller
                name="received_date"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    fullWidth
                    type="date"
                    label="Дата получения"
                    InputLabelProps={{ shrink: true }}
                    error={Boolean(errors.received_date)}
                    helperText={errors.received_date?.message}
                  />
                )}
              />
            </Grid>
            <Grid item xs={12}>
              <Controller
                name="comment"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    fullWidth
                    label="Комментарий"
                    placeholder="Необязательно"
                    multiline
                    minRows={1}
                    maxRows={3}
                    error={Boolean(errors.comment)}
                    helperText={errors.comment?.message}
                  />
                )}
              />
            </Grid>
            {submitError ? (
              <Grid item xs={12}>
                <Alert severity="error">{submitError}</Alert>
              </Grid>
            ) : null}
          </Grid>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={onClose} color="inherit" disabled={busy}>
            Отмена
          </Button>
          <Button
            type="submit"
            variant="contained"
            disabled={busy}
            startIcon={busy ? <CircularProgress size={16} color="inherit" /> : undefined}
          >
            Сохранить
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
};

export const IncomesPage = () => {
  const { notify } = useFeedback();
  const { data: today } = useToday();
  const browserToday = new Date();
  const [month, setMonth] = useState({
    year: browserToday.getFullYear(),
    month: browserToday.getMonth() + 1,
  });
  const initialized = useRef(false);
  const [dialog, setDialog] = useState<{ open: boolean; income: IncomeEntry | null }>({
    open: false,
    income: null,
  });
  const [deleteTarget, setDeleteTarget] = useState<IncomeEntry | null>(null);

  useEffect(() => {
    if (today && !initialized.current) {
      setMonth(monthFromDate(today.date));
      initialized.current = true;
    }
  }, [today]);

  const { start, end } = monthStartEnd(month.year, month.month);
  const incomesQuery = useIncomes(start, end);
  const deleteMutation = useDeleteIncome();
  const incomes = incomesQuery.data ?? [];
  const total = incomes.reduce((sum, item) => sum + parseCents(item.amount), 0);

  const isCurrentMonth = today ? monthFromDate(today.date).year === month.year && monthFromDate(today.date).month === month.month : false;
  const defaultDate = isCurrentMonth && today
    ? today.date
    : `${month.year}-${String(month.month).padStart(2, '0')}-01`;

  const handleDelete = async () => {
    if (!deleteTarget) {
      return;
    }
    try {
      await deleteMutation.mutateAsync(deleteTarget.id);
      notify('Доход удалён');
      setDeleteTarget(null);
    } catch (error) {
      notify(apiErrorMessage(error, 'Не удалось удалить доход'), 'error');
    }
  };

  return (
    <>
      <PageHeader
        title="Доходы"
        subtitle="Влияют только на фактический баланс. Дневной лимит не меняют."
        action={
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => setDialog({ open: true, income: null })}
          >
            Добавить доход
          </Button>
        }
      />

      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <IconButton
              aria-label="Предыдущий месяц"
              onClick={() => setMonth((prev) => addMonths(prev.year, prev.month, -1))}
            >
              <ChevronLeftIcon />
            </IconButton>
            <Box sx={{ textAlign: 'center' }}>
              <Typography variant="h6" sx={{ fontWeight: 700 }}>
                {formatMonthRu(month.year, month.month)}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {incomes.length} операций
              </Typography>
            </Box>
            <IconButton
              aria-label="Следующий месяц"
              onClick={() => setMonth((prev) => addMonths(prev.year, prev.month, 1))}
            >
              <ChevronRightIcon />
            </IconButton>
          </Box>

          <Box
            sx={{
              mt: 1,
              p: 2.5,
              borderRadius: 3,
              background: 'linear-gradient(135deg, rgba(22,163,74,0.12), rgba(15,118,110,0.06))',
              border: '1px solid rgba(22, 163, 74, 0.18)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 2,
            }}
          >
            <Box>
              <Typography variant="caption" color="text.secondary">
                Доходы за месяц
              </Typography>
              <Typography variant="h4" sx={{ color: 'success.dark', fontWeight: 800 }}>
                +{formatMoney(total / 100)}
              </Typography>
            </Box>
            <PaymentsIcon sx={{ fontSize: 42, color: 'success.main', opacity: 0.5 }} />
          </Box>
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <Typography variant="h6" sx={{ mb: 1.5 }}>
            Доходы периода
          </Typography>

          {incomesQuery.isLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
              <CircularProgress />
            </Box>
          ) : incomesQuery.isError ? (
            <Alert severity="error">Не удалось загрузить доходы.</Alert>
          ) : incomes.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 6 }}>
              <PaymentsIcon sx={{ fontSize: 46, color: 'text.disabled', mb: 1 }} />
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                За этот месяц доходов ещё нет. Добавьте зарплату или другой доход.
              </Typography>
              <Button
                variant="contained"
                startIcon={<AddIcon />}
                onClick={() => setDialog({ open: true, income: null })}
              >
                Добавить доход
              </Button>
            </Box>
          ) : (
            <Stack divider={<Divider flexItem />}>
              {incomes.map((income) => (
                <Box
                  key={income.id}
                  sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 1.5 }}
                >
                  <Box
                    sx={{
                      width: 42,
                      height: 42,
                      borderRadius: '50%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      bgcolor: 'rgba(22, 163, 74, 0.1)',
                      color: 'success.main',
                      flexShrink: 0,
                    }}
                  >
                    {SOURCE_ICON[income.source]}
                  </Box>
                  <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>
                        {SOURCE_LABEL[income.source]}
                      </Typography>
                      <Chip size="small" variant="outlined" label={formatDateRu(income.received_date)} />
                    </Stack>
                    {income.comment ? (
                      <Typography variant="caption" color="text.secondary" noWrap>
                        {income.comment}
                      </Typography>
                    ) : null}
                  </Box>
                  <Typography
                    variant="body1"
                    sx={{ fontWeight: 700, color: 'success.main', whiteSpace: 'nowrap' }}
                  >
                    +{formatMoney(income.amount)}
                  </Typography>
                  <IconButton
                    size="small"
                    aria-label="Изменить доход"
                    onClick={() => setDialog({ open: true, income })}
                  >
                    <EditIcon fontSize="small" />
                  </IconButton>
                  <IconButton
                    size="small"
                    color="error"
                    aria-label="Удалить доход"
                    onClick={() => setDeleteTarget(income)}
                  >
                    <DeleteOutlineIcon fontSize="small" />
                  </IconButton>
                </Box>
              ))}
            </Stack>
          )}
        </CardContent>
      </Card>

      <IncomeDialog
        open={dialog.open}
        initial={dialog.income}
        defaultDate={defaultDate}
        onClose={() => setDialog({ open: false, income: null })}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Удалить доход?"
        message={
          deleteTarget
            ? `Доход ${formatMoney(deleteTarget.amount)} будет удалён. Фактический баланс пересчитается.`
            : ''
        }
        loading={deleteMutation.isPending}
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </>
  );
};
