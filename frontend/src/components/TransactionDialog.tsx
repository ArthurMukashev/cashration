import { useEffect, useMemo, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Grid from '@mui/material/Grid';
import TextField from '@mui/material/TextField';
import MenuItem from '@mui/material/MenuItem';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import Alert from '@mui/material/Alert';
import CircularProgress from '@mui/material/CircularProgress';
import InputAdornment from '@mui/material/InputAdornment';
import type { Category, Transaction } from '../types';
import { useCategories, useCreateTransaction, useSettings, useToday, useUpdateTransaction } from '../api/hooks';
import { apiErrorMessage } from '../api/client';
import { useFeedback } from '../context/FeedbackContext';
import { centsToString, formatCents, parseCents } from '../utils/money';
import {
  isFutureWallTime,
  localDateOf,
  localWallTimeOf,
  nowWallTimeInTz,
  wallTimeToIso,
} from '../utils/date';

const schema = z.object({
  amount: z
    .string()
    .min(1, 'Введите сумму')
    .refine((value) => {
      const cents = parseCents(value);
      return Number.isFinite(cents) && cents > 0;
    }, 'Сумма должна быть больше 0'),
  category_id: z.string().min(1, 'Выберите категорию'),
  occurred_at: z.string().min(1, 'Укажите дату и время'),
  comment: z.string().max(500, 'Не больше 500 символов'),
});

type FormValues = z.infer<typeof schema>;

interface TransactionDialogProps {
  open: boolean;
  onClose: () => void;
  initial?: Transaction | null;
  presetCategoryId?: string;
  defaultDate?: string;
  onSaved?: () => void;
}

export const TransactionDialog = ({
  open,
  onClose,
  initial,
  presetCategoryId,
  defaultDate,
  onSaved,
}: TransactionDialogProps) => {
  const { data: settings } = useSettings();
  const { data: today } = useToday();
  const { data: categories = [] } = useCategories();
  const createMutation = useCreateTransaction();
  const updateMutation = useUpdateTransaction();
  const { notify } = useFeedback();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const resetKey = useRef('');

  const timezone = settings?.timezone ?? 'Europe/Moscow';
  const options = useMemo<Category[]>(() => {
    if (initial && !categories.some((item) => item.id === initial.category.id)) {
      return [initial.category, ...categories];
    }
    return categories;
  }, [categories, initial]);

  const {
    control,
    handleSubmit,
    reset,
    getValues,
    setValue,
    watch,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      amount: '',
      category_id: '',
      occurred_at: nowWallTimeInTz(timezone),
      comment: '',
    },
  });

  useEffect(() => {
    if (!open) {
      resetKey.current = '';
      return;
    }
    const key = `${initial?.id ?? 'new'}|${presetCategoryId ?? ''}|${defaultDate ?? ''}|${timezone}`;
    if (resetKey.current === key) {
      return;
    }
    resetKey.current = key;
    setSubmitError(null);
    let wallTime = nowWallTimeInTz(timezone);
    if (initial) {
      wallTime = localWallTimeOf(initial.occurred_at, timezone);
    } else if (defaultDate) {
      wallTime = `${defaultDate}T12:00`;
    }
    reset({
      amount: initial?.amount ?? '',
      category_id: initial?.category.id ?? presetCategoryId ?? '',
      occurred_at: wallTime,
      comment: initial?.comment ?? '',
    });
  }, [open, initial, presetCategoryId, defaultDate, timezone, reset]);

  useEffect(() => {
    if (!open || options.length === 0) {
      return;
    }
    if (!getValues('category_id')) {
      const preferred =
        presetCategoryId ??
        options.find((item) => item.affects_limit)?.id ??
        options[0].id;
      setValue('category_id', preferred);
    }
  }, [open, options, presetCategoryId, getValues, setValue]);

  const amountValue = watch('amount');
  const categoryId = watch('category_id');
  const occurredAtValue = watch('occurred_at');
  const selectedCategory = options.find((item) => item.id === categoryId);

  const preview = useMemo(() => {
    if (!today || !selectedCategory) {
      return null;
    }
    const cents = parseCents(amountValue);
    if (!Number.isFinite(cents) || cents <= 0) {
      return null;
    }
    const available = parseCents(today.daily_limit.available);
    const spent = parseCents(today.daily_limit.spent);
    const remaining = parseCents(today.daily_limit.remaining);
    const base = parseCents(today.daily_limit.base_limit);
    const balance = parseCents(today.actual_balance.balance);

    const newRemaining = selectedCategory.affects_limit
      ? available - spent - cents
      : remaining;
    return {
      affectsLimit: selectedCategory.affects_limit,
      remaining: newRemaining,
      tomorrow: newRemaining + base,
      balance: balance - cents,
    };
  }, [today, selectedCategory, amountValue]);

  let occursToday = false;
  if (occurredAtValue && today) {
    try {
      occursToday = localDateOf(wallTimeToIso(occurredAtValue, timezone), timezone) === today.date;
    } catch {
      occursToday = false;
    }
  }

  const submit = handleSubmit(async (values) => {
    setSubmitError(null);
    try {
      if (isFutureWallTime(values.occurred_at, timezone)) {
        setError('occurred_at', { message: 'Нельзя указывать будущее время' });
        return;
      }
      const payload = {
        category_id: values.category_id,
        amount: centsToString(parseCents(values.amount)),
        occurred_at: wallTimeToIso(values.occurred_at, timezone),
        comment: values.comment?.trim() ?? '',
      };
      if (initial) {
        await updateMutation.mutateAsync({ id: initial.id, input: payload });
        notify('Трата обновлена');
      } else {
        await createMutation.mutateAsync(payload);
        notify('Трата добавлена');
      }
      onSaved?.();
      onClose();
    } catch (error) {
      setSubmitError(apiErrorMessage(error, 'Не удалось сохранить трату'));
    }
  });

  const busy = isSubmitting || createMutation.isPending || updateMutation.isPending;

  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle sx={{ pb: 1 }}>{initial ? 'Изменить трату' : 'Новая трата'}</DialogTitle>
      <Box component="form" onSubmit={submit} noValidate>
        <DialogContent>
          <Stack spacing={2.5} sx={{ pt: 1 }}>
            <Grid container spacing={2}>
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
                      InputProps={{
                        endAdornment: <InputAdornment position="end">₽</InputAdornment>,
                      }}
                    />
                  )}
                />
              </Grid>
              <Grid item xs={12} sm={7}>
                <Controller
                  name="category_id"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      select
                      fullWidth
                      label="Категория"
                      error={Boolean(errors.category_id)}
                      helperText={errors.category_id?.message}
                    >
                      {options.map((category) => (
                        <MenuItem key={category.id} value={category.id}>
                          {category.icon} {category.name}
                          {!category.affects_limit ? ' · обязательная' : ''}
                        </MenuItem>
                      ))}
                    </TextField>
                  )}
                />
              </Grid>
            </Grid>

            <Controller
              name="occurred_at"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  fullWidth
                  type="datetime-local"
                  label="Дата и время"
                  InputLabelProps={{ shrink: true }}
                  inputProps={{ max: nowWallTimeInTz(timezone) }}
                  error={Boolean(errors.occurred_at)}
                  helperText={errors.occurred_at?.message}
                />
              )}
            />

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

            {preview ? (
              <Box
                sx={{
                  borderRadius: 3,
                  border: '1px solid',
                  borderColor: preview.remaining < 0 ? 'error.light' : 'divider',
                  bgcolor: preview.remaining < 0 ? 'rgba(220, 38, 38, 0.04)' : '#f8fafc',
                  p: 2,
                }}
              >
                <Typography variant="subtitle2" sx={{ mb: 1.5 }}>
                  После сохранения
                </Typography>
                <Stack spacing={1}>
                  <PreviewRow
                    label="Останется сегодня"
                    value={formatCents(preview.remaining)}
                    tone={preview.remaining < 0 ? 'error' : 'success'}
                  />
                  <PreviewRow label="Завтра будет" value={formatCents(preview.tomorrow)} />
                  <PreviewRow
                    label="На счету"
                    value={formatCents(preview.balance)}
                    tone={preview.balance < 0 ? 'error' : 'default'}
                  />
                </Stack>
                {!preview.affectsLimit ? (
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
                    Обязательная трата: дневной лимит не меняется.
                  </Typography>
                ) : null}
                {!occursToday ? (
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
                    Предпросмотр рассчитан от текущего дня. Леджер будет пересчитан с даты траты.
                  </Typography>
                ) : null}
              </Box>
            ) : null}

            {preview && preview.remaining < 0 ? (
              <Alert severity="warning">
                Трата уводит дневной остаток в минус. Сохранение не блокируется — минус перейдёт на
                следующий день.
              </Alert>
            ) : null}

            {preview && preview.balance < 0 ? (
              <Alert severity="info">
                После этой траты фактический баланс станет отрицательным.
              </Alert>
            ) : null}

            {submitError ? <Alert severity="error">{submitError}</Alert> : null}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3, pt: 1 }}>
          <Button onClick={onClose} color="inherit" disabled={busy}>
            Отмена
          </Button>
          <Button
            type="submit"
            variant="contained"
            disabled={busy}
            startIcon={busy ? <CircularProgress size={16} color="inherit" /> : undefined}
          >
            {initial ? 'Сохранить' : 'Добавить трату'}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
};

function PreviewRow({
  label,
  value,
  tone = 'default',
}: {
  label: string;
  value: string;
  tone?: 'default' | 'success' | 'error';
}) {
  const color =
    tone === 'success' ? 'success.main' : tone === 'error' ? 'error.main' : 'text.primary';
  return (
    <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2 }}>
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Typography variant="body2" sx={{ fontWeight: 700, color }}>
        {value}
      </Typography>
    </Box>
  );
}
