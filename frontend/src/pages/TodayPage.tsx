import { useEffect, useMemo, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Typography from '@mui/material/Typography';
import Stack from '@mui/material/Stack';
import Chip from '@mui/material/Chip';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Divider from '@mui/material/Divider';
import Avatar from '@mui/material/Avatar';
import Alert from '@mui/material/Alert';
import CircularProgress from '@mui/material/CircularProgress';
import Collapse from '@mui/material/Collapse';
import Tooltip from '@mui/material/Tooltip';
import { alpha } from '@mui/material/styles';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import AccountBalanceWalletIcon from '@mui/icons-material/AccountBalanceWallet';
import SavingsIcon from '@mui/icons-material/Savings';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import { PageHeader } from '../components/PageHeader';
import { CategoryAvatar } from '../components/CategoryAvatar';
import { TransactionDialog } from '../components/TransactionDialog';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { OnboardingDialog } from '../components/OnboardingDialog';
import {
  useCategories,
  useDeleteTransaction,
  useSettings,
  useToday,
  useTransactions,
} from '../api/hooks';
import { useAuth } from '../context/AuthContext';
import { useFeedback } from '../context/FeedbackContext';
import { apiErrorMessage } from '../api/client';
import type { Transaction } from '../types';
import { formatCents, formatMoney, parseCents } from '../utils/money';
import { formatDateRu, formatTimeRu, formatWeekdayRu } from '../utils/date';

interface DialogState {
  open: boolean;
  transaction?: Transaction | null;
  categoryId?: string;
}

export const TodayPage = () => {
  const { user } = useAuth();
  const { notify } = useFeedback();
  const { data: today, isLoading, isError, refetch } = useToday();
  const { data: settings } = useSettings();
  const { data: categories = [] } = useCategories();
  const transactionsQuery = useTransactions(
    today ? { from: today.date, to: today.date } : {},
    Boolean(today),
  );
  const deleteMutation = useDeleteTransaction();

  const [dialog, setDialog] = useState<DialogState>({ open: false });
  const [toDelete, setToDelete] = useState<Transaction | null>(null);
  const [showMandatory, setShowMandatory] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);

  const onboardingKey = user ? `cashration_onboarding_seen_${user.id}` : '';

  useEffect(() => {
    if (!onboardingKey) {
      return;
    }
    if (!localStorage.getItem(onboardingKey)) {
      setOnboardingOpen(true);
    }
  }, [onboardingKey]);

  const closeOnboarding = () => {
    if (onboardingKey) {
      localStorage.setItem(onboardingKey, '1');
    }
    setOnboardingOpen(false);
  };

  const transactions = useMemo(() => transactionsQuery.data ?? [], [transactionsQuery.data]);
  const timezone = settings?.timezone ?? 'Europe/Moscow';
  const quickCategories = useMemo(
    () => categories.filter((item) => item.affects_limit).slice(0, 6),
    [categories],
  );
  const mandatoryTransactions = useMemo(
    () => transactions.filter((item) => !item.category.affects_limit),
    [transactions],
  );

  if (isLoading && !today) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 12 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (isError || !today) {
    return (
      <Alert
        severity="error"
        action={
          <Button color="inherit" size="small" onClick={() => refetch()}>
            Повторить
          </Button>
        }
      >
        Не удалось загрузить данные дашборда.
      </Alert>
    );
  }

  const limit = today.daily_limit;
  const actual = today.actual_balance;
  const balanceCents = parseCents(actual.balance);
  const remainingCents = parseCents(limit.remaining);
  const isDebt = remainingCents < 0;

  const handleDelete = async () => {
    if (!toDelete) {
      return;
    }
    try {
      await deleteMutation.mutateAsync(toDelete.id);
      notify('Трата удалена');
      setToDelete(null);
    } catch (error) {
      notify(apiErrorMessage(error, 'Не удалось удалить трату'), 'error');
    }
  };

  return (
    <>
      <PageHeader
        title="Сегодня"
        subtitle={`${formatDateRu(today.date)}, ${formatWeekdayRu(today.date)}`}
        action={
          <Stack direction="row" spacing={0.5}>
            <Tooltip title="Как устроены три баланса">
              <IconButton onClick={() => setOnboardingOpen(true)} aria-label="Подсказка о балансах">
                <HelpOutlineIcon />
              </IconButton>
            </Tooltip>
            <Tooltip title="Настройки">
              <IconButton component={RouterLink} to="/settings" aria-label="Настройки">
                <SettingsOutlinedIcon />
              </IconButton>
            </Tooltip>
          </Stack>
        }
      />

      <Card
        sx={{
          mb: 3,
          border: 0,
          color: '#fff',
          position: 'relative',
          overflow: 'hidden',
          background: 'linear-gradient(135deg, #1d4ed8 0%, #2563eb 52%, #0f766e 125%)',
          boxShadow: '0 24px 50px -30px rgba(37, 99, 235, 0.9)',
        }}
      >
        <Box
          sx={{
            position: 'absolute',
            width: 340,
            height: 340,
            borderRadius: '50%',
            top: -170,
            right: -90,
            bgcolor: 'rgba(255,255,255,0.1)',
          }}
        />
        <CardContent sx={{ position: 'relative', p: { xs: 2.5, sm: 3.5 } }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 2 }}>
            <Box>
              <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.75)' }}>
                Доступно сегодня
              </Typography>
              <Typography
                sx={{
                  fontSize: { xs: 44, sm: 58 },
                  fontWeight: 800,
                  lineHeight: 1.05,
                  letterSpacing: '-0.04em',
                  mt: 0.5,
                }}
              >
                {formatMoney(limit.available)}
              </Typography>
              <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.72)', mt: 0.5 }}>
                база {formatMoney(limit.base_limit)} + сдача {formatMoney(limit.carry_over_in)}
              </Typography>
            </Box>
            <Chip
              label={`День ${today.period.day_number} из ${today.period.days_in_month}`}
              sx={{
                bgcolor: 'rgba(255,255,255,0.16)',
                color: '#fff',
                fontWeight: 600,
                border: '1px solid rgba(255,255,255,0.22)',
              }}
            />
          </Box>

          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' },
              gap: { xs: 1.5, sm: 0 },
              mt: 3,
              pt: 2.5,
              borderTop: '1px solid rgba(255,255,255,0.18)',
            }}
          >
            <HeroStat label="Потрачено" value={formatMoney(limit.spent)} />
            <HeroStat
              label="Останется"
              value={formatMoney(limit.remaining)}
              tone={isDebt ? 'warning' : 'default'}
              bordered
            />
            <HeroStat label="Завтра будет" value={formatMoney(limit.projected_tomorrow)} bordered />
          </Box>

          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' },
              gap: { xs: 1.25, sm: 2 },
              mt: 2.5,
              pt: 2.25,
              borderTop: '1px solid rgba(255,255,255,0.18)',
            }}
          >
            <HeroMini label="На счету" value={formatMoney(actual.balance)} />
            <HeroMini label="Копилка" value={formatMoney(today.savings_balance)} />
            <Box
              role="button"
              tabIndex={0}
              onClick={() => setShowMandatory((value) => !value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  setShowMandatory((value) => !value);
                }
              }}
              sx={{ cursor: 'pointer', borderRadius: 2, '&:focus-visible': { outline: '2px solid #fff' } }}
              aria-expanded={showMandatory}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.7)' }}>
                  Обязательные
                </Typography>
                <ExpandMoreIcon
                  sx={{
                    fontSize: 16,
                    color: 'rgba(255,255,255,0.7)',
                    transition: 'transform 0.2s',
                    transform: showMandatory ? 'rotate(180deg)' : 'none',
                  }}
                />
              </Box>
              <Typography variant="body2" sx={{ fontWeight: 700 }}>
                {formatMoney(today.mandatory_spent_today)}
              </Typography>
            </Box>
          </Box>

          <Collapse in={showMandatory}>
            <Box
              sx={{
                mt: 1.5,
                p: 1.75,
                borderRadius: 2.5,
                bgcolor: 'rgba(255,255,255,0.1)',
                border: '1px solid rgba(255,255,255,0.14)',
              }}
            >
              {mandatoryTransactions.length === 0 ? (
                <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.75)' }}>
                  Сегодня обязательных трат нет. Они не уменьшают дневной лимит.
                </Typography>
              ) : (
                <Stack spacing={1}>
                  {mandatoryTransactions.map((item) => (
                    <Box key={item.id} sx={{ display: 'flex', justifyContent: 'space-between', gap: 2 }}>
                      <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.82)' }}>
                        {item.category.icon} {item.comment || item.category.name}
                      </Typography>
                      <Typography variant="caption" sx={{ fontWeight: 700 }}>
                        {formatMoney(item.amount)}
                      </Typography>
                    </Box>
                  ))}
                  <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.6)' }}>
                    Обязательные траты уменьшают фактический баланс, но не дневной лимит.
                  </Typography>
                </Stack>
              )}
            </Box>
          </Collapse>

          {isDebt ? (
            <Box
              sx={{
                mt: 2,
                p: 1.5,
                borderRadius: 2.5,
                bgcolor: 'rgba(251, 191, 36, 0.16)',
                border: '1px solid rgba(251, 191, 36, 0.4)',
                display: 'flex',
                alignItems: 'center',
                gap: 1.25,
              }}
            >
              <WarningAmberIcon sx={{ color: '#fcd34d' }} fontSize="small" />
              <Typography variant="body2" sx={{ color: '#fef3c7' }}>
                Дневной лимит в минусе на {formatCents(-remainingCents)} — он перейдёт на
                следующий день.
              </Typography>
            </Box>
          ) : null}
        </CardContent>
      </Card>

      {!actual.income_received ? (
        <Alert
          severity="info"
          sx={{ mb: 3, borderRadius: 3 }}
          action={
            <Button color="inherit" size="small" component={RouterLink} to="/incomes">
              Добавить доход
            </Button>
          }
        >
          Доход за период ещё не введён — фактический баланс может быть отрицательным.
        </Alert>
      ) : null}

      <Grid container spacing={3}>
        <Grid item xs={12} md={7}>
          <Card sx={{ mb: 3 }}>
            <CardContent>
              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
                <Box>
                  <Typography variant="h6">Быстро добавить</Typography>
                  <Typography variant="caption" color="text.secondary">
                    Частые необязательные категории
                  </Typography>
                </Box>
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<AddIcon />}
                  onClick={() => setDialog({ open: true, transaction: null })}
                >
                  Другая трата
                </Button>
              </Stack>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                {quickCategories.length === 0 ? (
                  <Typography variant="body2" color="text.secondary">
                    Нет доступных категорий. Добавьте их в настройках.
                  </Typography>
                ) : (
                  quickCategories.map((category) => (
                    <Chip
                      key={category.id}
                      onClick={() =>
                        setDialog({ open: true, transaction: null, categoryId: category.id })
                      }
                      label={category.name}
                      avatar={
                        <Avatar
                          sx={{
                            bgcolor: `${alpha(category.color, 0.16)} !important`,
                            fontSize: 16,
                          }}
                        >
                          {category.icon}
                        </Avatar>
                      }
                      sx={{ bgcolor: alpha(category.color, 0.06), fontWeight: 600 }}
                    />
                  ))
                )}
              </Box>
            </CardContent>
          </Card>

          <Card>
            <CardContent>
              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
                <Box>
                  <Typography variant="h6">Траты сегодня</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {transactions.length === 0
                      ? 'Пока пусто'
                      : `${transactions.length} операц. на ${formatMoney(
                          transactions.reduce((sum, item) => sum + parseCents(item.amount), 0) / 100,
                        )}`}
                  </Typography>
                </Box>
                <Button
                  size="small"
                  component={RouterLink}
                  to="/transactions"
                  endIcon={<ArrowForwardIcon />}
                >
                  Все траты
                </Button>
              </Stack>

              {transactionsQuery.isLoading ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                  <CircularProgress size={28} />
                </Box>
              ) : transactions.length === 0 ? (
                <Box sx={{ textAlign: 'center', py: 5 }}>
                  <ReceiptLongIcon sx={{ fontSize: 44, color: 'text.disabled', mb: 1 }} />
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                    Сегодня ещё нет трат. Добавьте первую — лимит обновится сразу.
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
                <Stack divider={<Divider flexItem />}>
                  {transactions.map((item) => (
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
                          {!item.category.affects_limit ? ' · обязательно' : ''}
                        </Typography>
                      </Box>
                      <Typography
                        variant="body2"
                        sx={{
                          fontWeight: 700,
                          color: item.category.affects_limit ? 'error.main' : 'text.secondary',
                          whiteSpace: 'nowrap',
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
                        aria-label="Удалить трату"
                        color="error"
                        onClick={() => setToDelete(item)}
                      >
                        <DeleteOutlineIcon fontSize="small" />
                      </IconButton>
                    </Box>
                  ))}
                </Stack>
              )}
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={5}>
          <Card sx={{ mb: 3 }}>
            <CardContent>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 2 }}>
                <Box>
                  <Typography variant="caption" color="text.secondary">
                    Фактический баланс
                  </Typography>
                  <Typography
                    variant="h4"
                    sx={{ mt: 0.5, color: balanceCents < 0 ? 'error.main' : 'text.primary' }}
                  >
                    {formatMoney(actual.balance)}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    доходы − траты − копилка
                  </Typography>
                </Box>
                <Avatar sx={{ bgcolor: 'rgba(37, 99, 235, 0.1)', color: 'primary.main' }}>
                  <AccountBalanceWalletIcon />
                </Avatar>
              </Box>
              <Divider sx={{ my: 2 }} />
              <Stack spacing={1.25}>
                <BalanceRow label="Доходы за период" value={`+${formatMoney(actual.income_total)}`} />
                <BalanceRow label="Все траты" value={`−${formatMoney(actual.expenses_total)}`} />
                <BalanceRow label="Пополнения копилки" value={`−${formatMoney(actual.savings_deposits)}`} />
                <BalanceRow
                  label="Снятия из копилки"
                  value={`+${formatMoney(actual.savings_withdrawals)}`}
                />
              </Stack>
              {balanceCents < 0 ? (
                <Alert severity="error" sx={{ mt: 2 }}>
                  Баланс отрицательный — денег на счету меньше, чем потрачено с учётом копилки.
                </Alert>
              ) : null}
              {!actual.income_received ? (
                <Button
                  fullWidth
                  variant="outlined"
                  sx={{ mt: 2 }}
                  component={RouterLink}
                  to="/incomes"
                >
                  Ввести доход
                </Button>
              ) : null}
            </CardContent>
          </Card>

          <Card sx={{ mb: 3 }}>
            <CardContent>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 2 }}>
                <Box>
                  <Typography variant="caption" color="text.secondary">
                    Копилка
                  </Typography>
                  <Typography variant="h5" sx={{ mt: 0.5 }}>
                    {formatMoney(today.savings_balance)}
                  </Typography>
                  {settings ? (
                    <Typography variant="caption" color="text.secondary">
                      Цель: {formatMoney(settings.savings_target)}/мес
                    </Typography>
                  ) : null}
                </Box>
                <Avatar sx={{ bgcolor: 'rgba(124, 58, 237, 0.1)', color: '#7c3aed' }}>
                  <SavingsIcon />
                </Avatar>
              </Box>
              <Button
                fullWidth
                variant="outlined"
                sx={{ mt: 2 }}
                component={RouterLink}
                to="/savings"
                endIcon={<ArrowForwardIcon />}
              >
                Открыть копилку
              </Button>
            </CardContent>
          </Card>

          <Card sx={{ bgcolor: '#f8fafc' }}>
            <CardContent>
              <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
                Не путайте балансы
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Дневной лимит — только на необязательные траты. Фактический баланс — реальные
                деньги. Копилка — отдельная корзина: снятие из неё не увеличивает дневной лимит.
              </Typography>
              <Button size="small" sx={{ mt: 1.5 }} onClick={() => setOnboardingOpen(true)}>
                Показать ещё раз
              </Button>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <TransactionDialog
        open={dialog.open}
        initial={dialog.transaction ?? null}
        presetCategoryId={dialog.categoryId}
        onClose={() => setDialog({ open: false })}
      />

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Удалить трату?"
        message={
          toDelete
            ? `«${toDelete.comment || toDelete.category.name}» на ${formatMoney(toDelete.amount)}. Леджер будет пересчитан.`
            : ''
        }
        loading={deleteMutation.isPending}
        onConfirm={handleDelete}
        onClose={() => setToDelete(null)}
      />

      <OnboardingDialog open={onboardingOpen} onClose={closeOnboarding} />
    </>
  );
};

function HeroStat({
  label,
  value,
  tone = 'default',
  bordered = false,
}: {
  label: string;
  value: string;
  tone?: 'default' | 'warning';
  bordered?: boolean;
}) {
  return (
    <Box
      sx={{
        px: { sm: bordered ? 2.5 : 0 },
        pl: { xs: 0 },
        borderLeft: { sm: bordered ? '1px solid rgba(255,255,255,0.16)' : 'none' },
      }}
    >
      <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.68)' }}>
        {label}
      </Typography>
      <Typography
        variant="h6"
        sx={{ fontWeight: 700, color: tone === 'warning' ? '#fde68a' : '#fff', mt: 0.25 }}
      >
        {value}
      </Typography>
    </Box>
  );
}

function HeroMini({ label, value }: { label: string; value: string }) {
  return (
    <Box>
      <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.68)' }}>
        {label}
      </Typography>
      <Typography variant="body2" sx={{ fontWeight: 700 }}>
        {value}
      </Typography>
    </Box>
  );
}

function BalanceRow({ label, value }: { label: string; value: string }) {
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
