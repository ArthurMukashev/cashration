import { useEffect } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Typography from '@mui/material/Typography';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import MenuItem from '@mui/material/MenuItem';
import InputAdornment from '@mui/material/InputAdornment';
import Divider from '@mui/material/Divider';
import Alert from '@mui/material/Alert';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import SaveOutlinedIcon from '@mui/icons-material/SaveOutlined';
import CategoryOutlinedIcon from '@mui/icons-material/CategoryOutlined';
import LogoutIcon from '@mui/icons-material/Logout';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import EventRepeatOutlinedIcon from '@mui/icons-material/EventRepeatOutlined';
import { PageHeader } from '../components/PageHeader';
import { useCategories, useCurrentPeriod, useSettings, useUpdateSettings } from '../api/hooks';
import { useAuth } from '../context/AuthContext';
import { useFeedback } from '../context/FeedbackContext';
import { apiErrorMessage } from '../api/client';
import { TIMEZONES, addMonths, formatDateRu, formatMonthRu } from '../utils/date';
import { formatMoney, parseCents } from '../utils/money';

const schema = z.object({
  base_limit: z
    .string()
    .min(1, 'Введите лимит')
    .refine((value) => {
      const cents = parseCents(value);
      return Number.isFinite(cents) && cents > 0;
    }, 'Лимит должен быть больше 0'),
  savings_target: z
    .string()
    .min(1, 'Введите сумму')
    .refine((value) => {
      const cents = parseCents(value);
      return Number.isFinite(cents) && cents >= 0;
    }, 'Сумма не может быть отрицательной'),
  timezone: z.string().min(1, 'Выберите часовой пояс'),
});

type FormValues = z.infer<typeof schema>;

export const SettingsPage = () => {
  const { user, logout } = useAuth();
  const { notify } = useFeedback();
  const navigate = useNavigate();
  const { data: settings } = useSettings();
  const { data: period } = useCurrentPeriod();
  const { data: categories = [] } = useCategories(true);
  const updateMutation = useUpdateSettings();

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { base_limit: '', savings_target: '', timezone: 'Europe/Moscow' },
  });

  useEffect(() => {
    if (settings) {
      reset({
        base_limit: settings.base_limit,
        savings_target: settings.savings_target,
        timezone: settings.timezone,
      });
    }
  }, [settings, reset]);

  const effectiveFrom = (() => {
    if (settings?.effective_from) {
      return settings.effective_from;
    }
    const today = new Date();
    const next = addMonths(today.getFullYear(), today.getMonth() + 1, 1);
    return `${next.year}-${String(next.month).padStart(2, '0')}-01`;
  })();

  const onSubmit = handleSubmit(async (values) => {
    try {
      const updated = await updateMutation.mutateAsync({
        base_limit: values.base_limit,
        savings_target: values.savings_target,
        timezone: values.timezone,
      });
      reset({
        base_limit: updated.base_limit,
        savings_target: updated.savings_target,
        timezone: updated.timezone,
      });
      notify('Настройки сохранены. Действуют со следующего периода');
    } catch (error) {
      notify(apiErrorMessage(error, 'Не удалось сохранить настройки'), 'error');
    }
  });

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <>
      <PageHeader
        title="Настройки"
        subtitle="Лимит, цель накоплений и часовой пояс. Изменения применяются со следующего месяца."
      />

      <Alert icon={<EventRepeatOutlinedIcon />} severity="info" sx={{ mb: 3, borderRadius: 3 }}>
        Новые значения базового лимита и цели копилки начнут действовать с{' '}
        <strong>{formatDateRu(effectiveFrom)}</strong>. Текущий период сохраняет прежний снапшот и
        не пересчитывается.
      </Alert>

      <Grid container spacing={3}>
        <Grid item xs={12} md={7}>
          <Card>
            <CardContent sx={{ p: { xs: 2.5, sm: 3 } }}>
              <Typography variant="h6" sx={{ mb: 0.5 }}>
                Параметры периода
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
                База лимита задаётся вручную и не выводится из зарплаты.
              </Typography>

              <Stack component="form" spacing={2.5} onSubmit={onSubmit} noValidate>
                <Controller
                  name="base_limit"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      fullWidth
                      label="Базовый дневной лимит"
                      placeholder="1000.00"
                      inputMode="decimal"
                      error={Boolean(errors.base_limit)}
                      helperText={
                        errors.base_limit?.message ??
                        'Сколько можно тратить на необязательное каждый день'
                      }
                      InputProps={{ endAdornment: <InputAdornment position="end">₽/день</InputAdornment> }}
                    />
                  )}
                />

                <Controller
                  name="savings_target"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      fullWidth
                      label="Целевая сумма накоплений в месяц"
                      placeholder="10000.00"
                      inputMode="decimal"
                      error={Boolean(errors.savings_target)}
                      helperText={
                        errors.savings_target?.message ??
                        'В начале каждого периода копилка пополняется на эту сумму'
                      }
                      InputProps={{ endAdornment: <InputAdornment position="end">₽/мес</InputAdornment> }}
                    />
                  )}
                />

                <Controller
                  name="timezone"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      select
                      fullWidth
                      label="Часовой пояс"
                      error={Boolean(errors.timezone)}
                      helperText={
                        errors.timezone?.message ??
                        'Определяет, какая дата считается «сегодня» и к какому дню относится трата'
                      }
                    >
                      {TIMEZONES.map((zone) => (
                        <MenuItem key={zone.value} value={zone.value}>
                          {zone.label}
                        </MenuItem>
                      ))}
                    </TextField>
                  )}
                />

                <Stack direction="row" spacing={1.5} alignItems="center">
                  <Button
                    type="submit"
                    variant="contained"
                    startIcon={
                      isSubmitting || updateMutation.isPending ? (
                        <CircularProgress size={16} color="inherit" />
                      ) : (
                        <SaveOutlinedIcon />
                      )
                    }
                    disabled={isSubmitting || updateMutation.isPending || !isDirty}
                  >
                    Сохранить настройки
                  </Button>
                  {isDirty ? (
                    <Typography variant="caption" color="text.secondary">
                      Есть несохранённые изменения
                    </Typography>
                  ) : null}
                </Stack>
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={5}>
          <Card sx={{ mb: 3 }}>
            <CardContent>
              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
                <Typography variant="h6">Текущий период</Typography>
                {period ? (
                  <Chip
                    size="small"
                    color={period.status === 'active' ? 'success' : 'default'}
                    label={period.status === 'active' ? 'Активный' : 'Закрыт'}
                  />
                ) : null}
              </Stack>
              {period ? (
                <>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                    {formatMonthRu(period.year, period.month)} · снапшот на старте периода
                  </Typography>
                  <Stack spacing={1.25}>
                    <SettingSnapshotRow label="Базовый лимит" value={formatMoney(period.base_limit)} />
                    <SettingSnapshotRow label="Цель копилки" value={formatMoney(period.savings_target)} />
                    <SettingSnapshotRow label="Стартовый перенос" value={formatMoney(period.initial_carry_over)} />
                  </Stack>
                </>
              ) : (
                <CircularProgress size={24} />
              )}
            </CardContent>
          </Card>

          <Card sx={{ mb: 3 }}>
            <CardContent>
              <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 1 }}>
                <CategoryOutlinedIcon color="primary" />
                <Typography variant="h6">Категории</Typography>
              </Stack>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                {categories.filter((item) => !item.archived).length} активных категорий. Системные
                можно архивировать, но не удалять.
              </Typography>
              <Button
                fullWidth
                variant="outlined"
                component={RouterLink}
                to="/categories"
                endIcon={<ArrowForwardIcon />}
              >
                Управлять категориями
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardContent>
              <Typography variant="h6" sx={{ mb: 0.5 }}>
                Аккаунт
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ wordBreak: 'break-all' }}>
                {user?.email}
              </Typography>
              <Divider sx={{ my: 2 }} />
              <Button
                variant="text"
                color="error"
                startIcon={<LogoutIcon />}
                onClick={handleLogout}
              >
                Выйти из аккаунта
              </Button>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 2 }}>
                Демо-версия хранит данные локально в браузере. Для продакшена API подключается через
                VITE_API_URL.
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </>
  );
};

function SettingSnapshotRow({ label, value }: { label: string; value: string }) {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2 }}>
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Typography variant="body2" sx={{ fontWeight: 600 }}>
        {value}
      </Typography>
    </Box>
  );
}
