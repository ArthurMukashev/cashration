import { useState } from 'react';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router-dom';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Button from '@mui/material/Button';
import Alert from '@mui/material/Alert';
import Typography from '@mui/material/Typography';
import Link from '@mui/material/Link';
import InputAdornment from '@mui/material/InputAdornment';
import IconButton from '@mui/material/IconButton';
import Divider from '@mui/material/Divider';
import CircularProgress from '@mui/material/CircularProgress';
import Visibility from '@mui/icons-material/Visibility';
import VisibilityOff from '@mui/icons-material/VisibilityOff';
import { AuthShell } from '../components/AuthShell';
import { useAuth } from '../context/AuthContext';
import { useFeedback } from '../context/FeedbackContext';
import { apiErrorMessage } from '../api/client';

const schema = z.object({
  email: z.string().min(1, 'Введите email').email('Некорректный email'),
  password: z.string().min(1, 'Введите пароль'),
});

type FormValues = z.infer<typeof schema>;

export const LoginPage = () => {
  const { login, loginDemo } = useAuth();
  const { notify } = useFeedback();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/';
  const [error, setError] = useState<string | null>(null);
  const [demoLoading, setDemoLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const { control, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setError(null);
    try {
      await login(values);
      notify('С возвращением!');
      navigate(from, { replace: true });
    } catch (submitError) {
      setError(apiErrorMessage(submitError, 'Не удалось войти'));
    }
  });

  const handleDemo = async () => {
    setError(null);
    setDemoLoading(true);
    try {
      await loginDemo();
      notify('Демо-аккаунт готов: доход, траты и копилка уже заполнены');
      navigate('/', { replace: true });
    } catch (submitError) {
      setError(apiErrorMessage(submitError, 'Не удалось открыть демо-аккаунт'));
    } finally {
      setDemoLoading(false);
    }
  };

  const busy = isSubmitting || demoLoading;

  return (
    <AuthShell
      title="Вход"
      subtitle="Дневной лимит, фактический баланс и копилка — всё в одном месте."
      footer={
        <Typography variant="body2" color="text.secondary">
          Нет аккаунта?{' '}
          <Link component={RouterLink} to="/register" sx={{ fontWeight: 700 }}>
            Зарегистрироваться
          </Link>
        </Typography>
      }
    >
      <Stack component="form" spacing={2.25} onSubmit={onSubmit} noValidate>
        <Controller
          name="email"
          control={control}
          render={({ field }) => (
            <TextField
              {...field}
              fullWidth
              label="Email"
              type="email"
              autoComplete="email"
              error={Boolean(errors.email)}
              helperText={errors.email?.message}
            />
          )}
        />
        <Controller
          name="password"
          control={control}
          render={({ field }) => (
            <TextField
              {...field}
              fullWidth
              label="Пароль"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              error={Boolean(errors.password)}
              helperText={errors.password?.message}
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton
                      aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'}
                      onClick={() => setShowPassword((value) => !value)}
                      edge="end"
                    >
                      {showPassword ? <VisibilityOff /> : <Visibility />}
                    </IconButton>
                  </InputAdornment>
                ),
              }}
            />
          )}
        />

        {error ? <Alert severity="error">{error}</Alert> : null}

        <Button
          type="submit"
          variant="contained"
          size="large"
          fullWidth
          disabled={busy}
          startIcon={isSubmitting ? <CircularProgress size={18} color="inherit" /> : undefined}
        >
          Войти
        </Button>

        <Divider>
          <Typography variant="caption" color="text.secondary">
            или
          </Typography>
        </Divider>

        <Button
          variant="outlined"
          size="large"
          fullWidth
          onClick={handleDemo}
          disabled={busy}
          startIcon={demoLoading ? <CircularProgress size={18} /> : <span aria-hidden>✨</span>}
        >
          Войти в демо-аккаунт
        </Button>
        <Typography variant="caption" color="text.secondary" align="center">
          В демо уже есть доход 40 000 ₽, лимит 1 000 ₽, копилка 10 000 ₽ и траты за неделю.
          Данные хранятся локально в браузере.
        </Typography>
      </Stack>
    </AuthShell>
  );
};
