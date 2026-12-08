import { useState } from 'react';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Typography from '@mui/material/Typography';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Alert from '@mui/material/Alert';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogActions from '@mui/material/DialogActions';
import TextField from '@mui/material/TextField';
import InputAdornment from '@mui/material/InputAdornment';
import AddIcon from '@mui/icons-material/Add';
import RemoveIcon from '@mui/icons-material/Remove';
import SavingsIcon from '@mui/icons-material/Savings';
import AutorenewIcon from '@mui/icons-material/Autorenew';
import AddCircleOutlineIcon from '@mui/icons-material/AddCircleOutline';
import RemoveCircleOutlineIcon from '@mui/icons-material/RemoveCircleOutline';
import { PageHeader } from '../components/PageHeader';
import { useCurrentPeriod, useDepositSavings, useSettings, useSavings, useWithdrawSavings } from '../api/hooks';
import { useFeedback } from '../context/FeedbackContext';
import { apiErrorMessage } from '../api/client';
import type { SavingsSource } from '../types';
import { formatDateTimeRu } from '../utils/date';
import { centsToString, formatMoney, parseCents } from '../utils/money';

const SOURCE_LABEL: Record<SavingsSource, string> = {
  monthly_target: 'Автопополнение',
  manual_deposit: 'Пополнение вручную',
  manual_withdraw: 'Снятие',
};

type DialogMode = 'deposit' | 'withdraw' | null;

export const SavingsPage = () => {
  const { notify } = useFeedback();
  const { data: savings, isLoading, isError, refetch } = useSavings();
  const { data: settings } = useSettings();
  const { data: period } = useCurrentPeriod();
  const depositMutation = useDepositSavings();
  const withdrawMutation = useWithdrawSavings();

  const [mode, setMode] = useState<DialogMode>(null);
  const [amount, setAmount] = useState('');
  const [comment, setComment] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const timezone = settings?.timezone ?? 'Europe/Moscow';
  const balanceCents = savings ? parseCents(savings.balance) : 0;

  const openDialog = (nextMode: Exclude<DialogMode, null>) => {
    setMode(nextMode);
    setAmount('');
    setComment('');
    setFormError(null);
  };

  const closeDialog = () => {
    if (depositMutation.isPending || withdrawMutation.isPending) {
      return;
    }
    setMode(null);
  };

  const submit = async () => {
    const cents = parseCents(amount);
    if (!Number.isFinite(cents) || cents <= 0) {
      setFormError('Введите сумму больше 0');
      return;
    }
    if (mode === 'withdraw' && cents > balanceCents) {
      setFormError('Недостаточно средств в копилке');
      return;
    }
    setFormError(null);
    try {
      if (mode === 'deposit') {
        await depositMutation.mutateAsync({ amount: centsToString(cents), comment });
        notify('Копилка пополнена');
      } else {
        await withdrawMutation.mutateAsync({ amount: centsToString(cents), comment });
        notify('Деньги сняты из копилки');
      }
      setMode(null);
    } catch (error) {
      setFormError(apiErrorMessage(error, 'Не удалось выполнить операцию'));
    }
  };

  if (isLoading && !savings) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 12 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (isError || !savings) {
    return (
      <Alert
        severity="error"
        action={
          <Button color="inherit" size="small" onClick={() => refetch()}>
            Повторить
          </Button>
        }
      >
        Не удалось загрузить копилку.
      </Alert>
    );
  }

  const busy = depositMutation.isPending || withdrawMutation.isPending;

  return (
    <>
      <PageHeader
        title="Копилка"
        subtitle="Изолированная корзина накоплений. Снятие не увеличивает дневной лимит."
        action={
          <Stack direction="row" spacing={1}>
            <Button
              variant="outlined"
              startIcon={<RemoveIcon />}
              onClick={() => openDialog('withdraw')}
              disabled={balanceCents <= 0}
            >
              Снять
            </Button>
            <Button variant="contained" startIcon={<AddIcon />} onClick={() => openDialog('deposit')}>
              Пополнить
            </Button>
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
          background: 'linear-gradient(135deg, #4c1d95 0%, #7c3aed 48%, #0f766e 130%)',
          boxShadow: '0 24px 50px -30px rgba(124, 58, 237, 0.8)',
        }}
      >
        <Box
          sx={{
            position: 'absolute',
            width: 300,
            height: 300,
            borderRadius: '50%',
            top: -150,
            right: -80,
            bgcolor: 'rgba(255,255,255,0.1)',
          }}
        />
        <CardContent sx={{ position: 'relative', p: { xs: 2.5, sm: 3.5 } }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 2 }}>
            <Box>
              <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.75)' }}>
                Баланс копилки
              </Typography>
              <Typography
                sx={{
                  fontSize: { xs: 42, sm: 54 },
                  fontWeight: 800,
                  lineHeight: 1.05,
                  letterSpacing: '-0.04em',
                  mt: 0.5,
                }}
              >
                {formatMoney(savings.balance)}
              </Typography>
              <Stack direction="row" spacing={1} sx={{ mt: 1.5 }} flexWrap="wrap" useFlexGap>
                {period ? (
                  <Chip
                    label={`Цель месяца: ${formatMoney(period.savings_target)}`}
                    size="small"
                    sx={{
                      bgcolor: 'rgba(255,255,255,0.16)',
                      color: '#fff',
                      border: '1px solid rgba(255,255,255,0.22)',
                    }}
                  />
                ) : null}
                <Chip
                  label={`${savings.entries.length} операций`}
                  size="small"
                  sx={{
                    bgcolor: 'rgba(255,255,255,0.16)',
                    color: '#fff',
                    border: '1px solid rgba(255,255,255,0.22)',
                  }}
                />
              </Stack>
            </Box>
            <Box
              sx={{
                width: 58,
                height: 58,
                borderRadius: 3,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                bgcolor: 'rgba(255,255,255,0.16)',
              }}
            >
              <SavingsIcon sx={{ fontSize: 32 }} />
            </Box>
          </Box>
          <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.7)', mt: 2.5 }}>
            Накопления уменьшают фактический баланс на счету, но не трогают дневной лимит.
          </Typography>
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <Typography variant="h6" sx={{ mb: 1.5 }}>
            История операций
          </Typography>
          {savings.entries.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 6 }}>
              <SavingsIcon sx={{ fontSize: 46, color: 'text.disabled', mb: 1 }} />
              <Typography variant="body2" color="text.secondary">
                Копилка пока пуста. Пополните её вручную или задайте цель в настройках — она будет
                пополняться автоматически в начале месяца.
              </Typography>
            </Box>
          ) : (
            <Stack divider={<Divider flexItem />}>
              {savings.entries.map((entry) => {
                const positive = parseCents(entry.amount) > 0;
                const icon =
                  entry.source === 'monthly_target' ? (
                    <AutorenewIcon fontSize="small" />
                  ) : positive ? (
                    <AddCircleOutlineIcon fontSize="small" />
                  ) : (
                    <RemoveCircleOutlineIcon fontSize="small" />
                  );
                return (
                  <Box key={entry.id} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 1.5 }}>
                    <Box
                      sx={{
                        width: 42,
                        height: 42,
                        borderRadius: '50%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        bgcolor: positive ? 'rgba(22, 163, 74, 0.1)' : 'rgba(220, 38, 38, 0.1)',
                        color: positive ? 'success.main' : 'error.main',
                      }}
                    >
                      {icon}
                    </Box>
                    <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                      <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>
                        {SOURCE_LABEL[entry.source]}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {formatDateTimeRu(entry.created_at, timezone)}
                        {entry.comment ? ` · ${entry.comment}` : ''}
                      </Typography>
                    </Box>
                    <Typography
                      variant="body1"
                      sx={{
                        fontWeight: 700,
                        whiteSpace: 'nowrap',
                        color: positive ? 'success.main' : 'error.main',
                      }}
                    >
                      {positive ? '+' : '−'}
                      {formatMoney(Math.abs(parseCents(entry.amount)) / 100)}
                    </Typography>
                  </Box>
                );
              })}
            </Stack>
          )}
        </CardContent>
      </Card>

      <Dialog open={mode !== null} onClose={closeDialog} fullWidth maxWidth="xs">
        <DialogTitle>{mode === 'deposit' ? 'Пополнить копилку' : 'Снять из копилки'}</DialogTitle>
        <Box
          component="form"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <DialogContent>
            <DialogContentText sx={{ mb: 2 }}>
              {mode === 'deposit'
                ? 'Деньги уйдут со счёта в копилку. Дневной лимит не изменится.'
                : `Доступно к снятию: ${formatMoney(savings.balance)}. Дневной лимит не изменится.`}
            </DialogContentText>
            <Stack spacing={2}>
              <TextField
                autoFocus
                fullWidth
                label="Сумма"
                placeholder="0,00"
                inputMode="decimal"
                value={amount}
                onChange={(event) => {
                  setAmount(event.target.value);
                  setFormError(null);
                }}
                InputProps={{ endAdornment: <InputAdornment position="end">₽</InputAdornment> }}
                error={Boolean(formError)}
              />
              <TextField
                fullWidth
                label="Комментарий"
                placeholder="Необязательно"
                value={comment}
                onChange={(event) => setComment(event.target.value)}
              />
              {formError ? <Alert severity="error">{formError}</Alert> : null}
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2.5 }}>
            <Button onClick={closeDialog} color="inherit" disabled={busy}>
              Отмена
            </Button>
            <Button
              type="submit"
              variant="contained"
              disabled={busy}
              startIcon={busy ? <CircularProgress size={16} color="inherit" /> : undefined}
            >
              {mode === 'deposit' ? 'Пополнить' : 'Снять'}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>
    </>
  );
};
